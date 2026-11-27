# ShopSphere - Multi-Vendor E-Commerce Marketplace — API Documentation

ShopSphere is a multi-vendor e-commerce marketplace platform that enables customers to browse product catalogs across stores, manage carts and wishlists, perform multi-store checkout in a single transaction, process payments, and write verified reviews. On the vendor and operations side, the system provides a seller portal (product, variant, and stock management, order fulfillment, sales reports, and ledger) as well as an administrator panel (store, user, product, and review moderation, commissions, categories, vouchers, support tickets, and refunds).

**Actual Architecture & Tech Stack:**
- **Language & Runtime:** PHP `^8.3` (lockfile dependencies target PHP `>= 8.4.1`; Docker container uses `composer:2` image)
- **Framework:** Laravel `^13.17` (`v13.40.0` in `composer.lock`)
- **Database:** MySQL `8.4` (`compose.yaml`, internal port `3306`, database `shopsphere`; default `.env.example` uses SQLite for minimal local setup)
- **Queue & Scheduler:** `database` queue driver (`queue:work`) for sending verification/password-reset emails, and scheduler (`schedule:work`) running `orders:expire` every minute
- **Default Ports:**
  - Backend API: `http://localhost:8000` (Docker bind `127.0.0.1:8000:8000`)
  - Frontend Proxy (Next.js): `http://localhost:3100` (container port `3000`, `API_INTERNAL_URL=http://backend:8000`)
  - Mailpit (SMTP Testing UI): `http://localhost:8025` (SMTP port `1025`)

---

## 1. General Information & Base URL

### Base URL
- **Direct Backend Access (Development / Docker):** `http://localhost:8000/api`
- **Browser Access via Frontend Proxy (Same-Origin):** `http://localhost:3100/api`
- **Built-in Framework Healthcheck (Root, outside `/api`):** `http://localhost:8000/up`

All API endpoints in `backend/routes/api.php` automatically have the `/api` prefix (configured in `backend/bootstrap/app.php`).

### Request & Response Format
- **Primary Data Format:** JSON (`Content-Type: application/json`, `Accept: application/json`).
- **File Uploads:** `multipart/form-data` for product image upload (`POST /api/seller/uploads`) and store application (`POST /api/seller/store-applications`) endpoints.
- **Currency:** All prices, shipping fees, discounts, commissions, and payment totals are represented as **integer Rupiah (IDR)** without decimals/floating points.
- **Timestamp Format:** ISO-8601 UTC (e.g., `2026-11-27T07:23:26.000000Z` on Eloquent timestamp columns, and `2026-11-27T07:23:26+00:00` on `history` JSON entries in `seller_orders`). Application timezone in `config/app.php` is `UTC`.
- **ID Type:** Auto-increment integer (`unsignedBigInteger`). Some public resources use string `slug` (`products/{slug}`, `stores/{slug}`), and the media endpoint uses a filename (`media/{name}`).

---

## 2. Authentication & Authorization

### Authentication Mechanism
ShopSphere does not use JWT or Laravel Sanctum personal access tokens; authentication is handled by custom middleware `ApiSession` (`alias: session.api`) using a 64-character random token (`Str::random(64)`) stored in the `api_tokens` table as a `SHA-256` hash with a **7-day** (`10080` minutes) expiration.

Credentials can be sent in two ways:
1. **HttpOnly Session Cookie (`shopsphere_session`):**
   - Automatically issued by `POST /api/auth/login` and `POST /api/auth/register`.
   - Cookie attributes: `HttpOnly = true`, `SameSite = Strict`, `Path = /`, `Secure = AUTH_COOKIE_SECURE` (default `false` in local environments), lifetime `10080` minutes (7 days).
   - **CSRF / Origin Protection (`ApiOrigin` & `ApiSession`):** Every mutating request (other than `GET`, `HEAD`, `OPTIONS`) that does **not** carry a Bearer token and is **not** an `/api/webhooks/*` route must include an `Origin` header matching `FRONTEND_URL` exactly (`http://localhost:3100` in Docker, default `http://localhost:3000`). Otherwise, the server rejects it with HTTP `403`.
2. **Bearer Token Header (`Authorization: Bearer <token>`):**
   - Supported by `ApiSession` for internal API clients or automated testing. When using a Bearer token, the `Origin` header check on mutations is skipped.
   - Login/register endpoints do not return the raw token in the JSON body (only via `Set-Cookie`).

### Login, Session & Logout Flow
- **Login (`POST /api/auth/login`) / Register (`POST /api/auth/register`):** Validates credentials & `active = true` status, creates an entry in `api_tokens`, and sends the `shopsphere_session` cookie along with `user` data and the `store` relation.
- **Session Check (`GET /api/me`):** Returns the active user profile along with the `store` relation and `sandbox` mode flag.
- **Logout (`POST /api/auth/logout`):** Deletes the current token hash from the `api_tokens` table and clears the `shopsphere_session` cookie.
- **Password Reset (`POST /api/auth/reset-password`) & Account Deactivation (`PATCH /api/admin/users/{id}`):** Deletes **all** tokens belonging to the user in `api_tokens`, immediately revoking all active sessions.

### Roles & Permissions Table (RBAC)
Permissions in `ApiSession` are checked based on a combination of `users.role`, account active status (`users.active`), store status (`stores.status`), and email verification (`email_verified_at`):

| Access Level / Middleware | Code Condition (`ApiSession` / Controller) | Access Scope |
| :--- | :--- | :--- |
| **Public** (without `session.api`) | No token required | Healthcheck, active product/category/store catalog, public media, public auth (`login`, `register`, `forgot-password`, `reset-password`, `verify-email`), and payment webhook. |
| **Customer / Authenticated User** (`session.api`) | Valid token in `api_tokens` & `user.active === true` | Personal profile, addresses, cart, wishlist, checkout quote, order list/detail/cancel/complete, payments, reviews (requires `COMPLETED` order), notifications, support tickets, and store applications. |
| **Email-Verified Customer** | `session.api` + `$user->hasVerifiedEmail()` (`email_verified_at !== null`) | Required specifically for `POST /api/checkout` (unverified users are rejected with `403`). |
| **Seller** (`session.api:seller`) | `session.api` + `$user->store?->status === 'ACTIVE'` | Seller portal: store dashboard, product & variant CRUD, inventory updates, order fulfillment status updates, reject/refund new orders, update store profile, upload product images, and sales reports/CSV. *(Note: a seller's `users.role` remains `'customer'`; authorization is determined by store status `'ACTIVE'`.)* |
| **Administrator** (`session.api:admin`) | `session.api` + `$user->role === 'admin'` | Admin panel: global statistics dashboard, review/suspend stores, download private store verification documents, activate/deactivate non-admin users, moderate products & reviews, set global commission, manage categories & vouchers, update support tickets, and refund orders before shipment. |

---

## 3. Standard Response Format & Error Handling

### Success Response Patterns
The Laravel backend returns Eloquent models, JSON array collections, or Laravel pagination objects directly without an extra global `data` wrapper (except on paginated endpoints).

- **Single Resource:** Direct JSON object (or an object with specific keys such as `{"user": {...}}` in the authentication module, or `{"payment": {...}, "instructions": {...}, "sandbox": true}` in payments).
- **List / Collection (Non-Paginated):** JSON array `[ {...}, {...} ]` (e.g., `GET /api/categories`, `GET /api/cart`, `GET /api/orders`).
- **Pagination (`GET /api/products` only):** Standard Laravel pagination object (`paginate(12)`):
```json
{
  "current_page": 1,
  "data": [ ... ],
  "first_page_url": "http://localhost:8000/api/products?page=1",
  "from": 1,
  "last_page": 2,
  "last_page_url": "http://localhost:8000/api/products?page=2",
  "links": [ ... ],
  "next_page_url": "http://localhost:8000/api/products?page=2",
  "path": "http://localhost:8000/api/products",
  "per_page": 12,
  "prev_page_url": null,
  "to": 12,
  "total": 18
}
```

### Error Response Patterns
Based on `backend/bootstrap/app.php` (`$e->shouldRenderJsonWhen(fn (Request $r) => $r->is('api/*') || $r->expectsJson())`), all errors on `/api/*` paths are rendered as standard Laravel JSON:

- **Validation Error (`422 Unprocessable Content`):**
```json
{
  "message": "The email field must be a valid email address.",
  "errors": {
    "email": [
      "The email field must be a valid email address."
    ]
  }
}
```
- **Business / Authorization / Conflict Error (`401`, `403`, `404`, `409`, `422` from `abort()`, `429`, `503`):**
```json
{
  "message": "Origin tidak diizinkan."
}
```
*(Note: When `APP_DEBUG=false` as in `compose.yaml`, `ModelNotFoundException` returns a generic HTTP 404 message without a stack trace.)*

### HTTP Status Code Table

| Status Code | Meaning | When Used in Code |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Almost all GET, PATCH, DELETE, login, register, logout, cart mutations, quote, payment simulation/webhook, and resource updates. |
| `201 Created` | New resource created | Controllers that directly return a newly created Eloquent model (`POST /me/addresses`, `POST /checkout` when a new order is created, `POST /products/{product}/reviews`, new `POST /seller/store-applications`, `POST /seller/products`, `POST /admin/categories`, `POST /admin/vouchers`). |
| `302 Found` | Redirect | `GET /api/auth/verify-email/{id}/{hash}` redirects to `{FRONTEND_URL}/akun?verified=1`. |
| `401 Unauthorized` | Unauthenticated | Missing/expired token or cookie, inactive user (`"Silakan masuk kembali."`), or invalid webhook HMAC signature (`"Signature tidak valid."`). |
| `403 Forbidden` | Forbidden / access denied | Disallowed Origin, not an active admin/seller, unverified email on checkout, reviewing an item not yet `COMPLETED`, or invalid email verification URL signature. |
| `404 Not Found` | Resource not found / not owned | Slug/ID does not exist, resource belongs to another user/store (ownership check via `findOrFail`), media filename fails regex, store document missing on disk, or sandbox endpoint called outside `local`/`testing` or when `PAYMENT_SANDBOX=false`. |
| `409 Conflict` | State / price / idempotency conflict | `expected_total` on checkout differs from server calculation, or webhook `event_id` was already used for a different payment/payload. |
| `422 Unprocessable Content` | Input validation or business rule failed | Invalid fields, wrong login credentials, insufficient stock/voucher quota, invalid `Idempotency-Key`, out-of-order status transition, or refund requested after shipment. |
| `429 Too Many Requests` | Rate limit exceeded | Exceeded `throttle` quota (`auth`, `registration`, `checkout`, `refund`, or `api`). |
| `503 Service Unavailable` | Service unavailable | `RefundService::refund()` called when `PAYMENT_SANDBOX` is inactive or outside `local`/`testing` (`"Adapter refund live belum dikonfigurasi."`). |

---

## 4. Endpoint Summary (Quick Reference)

All paths below are under the `/api` prefix (except Laravel's built-in `/up`).

| Module | Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| System & Media | `GET` | `/api/health` | Public | Check API service health status |
| System & Media | `GET` | `/api/media/{name}` | Public | Serve public product/store image file from storage |
| Authentication | `POST` | `/api/auth/register` | Public | Register a new customer account & send verification email |
| Authentication | `POST` | `/api/auth/login` | Public | Sign in with email & password (sets session cookie) |
| Authentication | `POST` | `/api/auth/logout` | Auth (`session.api`) | Sign out & revoke active session token |
| Authentication | `POST` | `/api/auth/forgot-password` | Public | Request a password reset link |
| Authentication | `POST` | `/api/auth/reset-password` | Public | Reset password & revoke all existing sessions |
| Authentication | `GET` | `/api/auth/verify-email/{id}/{hash}` | Public (Signed URL) | Verify email address & redirect to frontend |
| Authentication | `POST` | `/api/auth/resend-verification` | Auth (`session.api`) | Resend verification email |
| Authentication | `GET` | `/api/me` | Auth (`session.api`) | Get active user profile, store & sandbox flag |
| Authentication | `PATCH` | `/api/me` | Auth (`session.api`) | Update user name, phone, and avatar URL |
| Catalog | `GET` | `/api/categories` | Public | List all categories with active product counts |
| Catalog | `GET` | `/api/products` | Public | Search, filter, sort & paginate active products |
| Catalog | `GET` | `/api/products/{slug}` | Public | Active product detail with variants, store & reviews |
| Catalog | `GET` | `/api/stores` | Public | List active stores with active product counts |
| Catalog | `GET` | `/api/stores/{slug}` | Public | Active store profile without private document path |
| Customer - Addresses | `GET` | `/api/me/addresses` | Auth (`session.api`) | List user shipping addresses |
| Customer - Addresses | `POST` | `/api/me/addresses` | Auth (`session.api`) | Add a new shipping address |
| Customer - Addresses | `PATCH` | `/api/me/addresses/{id}` | Auth (`session.api`) | Update own shipping address |
| Customer - Addresses | `DELETE` | `/api/me/addresses/{id}` | Auth (`session.api`) | Delete own shipping address |
| Customer - Cart | `GET` | `/api/cart` | Auth (`session.api`) | Get cart contents with variant & store info |
| Customer - Cart | `POST` | `/api/cart/items` | Auth (`session.api`) | Add item to cart |
| Customer - Cart | `PATCH` | `/api/cart/items/{id}` | Auth (`session.api`) | Update cart item quantity |
| Customer - Cart | `DELETE` | `/api/cart/items/{id}` | Auth (`session.api`) | Remove item from cart |
| Customer - Wishlist | `GET` | `/api/wishlist` | Auth (`session.api`) | List products in user's wishlist |
| Customer - Wishlist | `POST` | `/api/wishlist/items` | Auth (`session.api`) | Add/remove (toggle) product in wishlist |
| Customer - Orders | `POST` | `/api/checkout/quote` | Auth (`session.api`) | Simulate/calculate checkout breakdown, shipping & voucher |
| Customer - Orders | `POST` | `/api/checkout` | Auth + Email Verified | Create idempotent multi-vendor checkout transaction |
| Customer - Orders | `GET` | `/api/orders` | Auth (`session.api`) | List user orders (releases expired orders) |
| Customer - Orders | `GET` | `/api/orders/{id}` | Auth (`session.api`) | Get own order detail |
| Customer - Orders | `POST` | `/api/orders/{id}/cancel` | Auth (`session.api`) | Cancel order while payment is still `PENDING` |
| Customer - Orders | `POST` | `/api/seller-orders/{id}/complete` | Auth (`session.api`) | Confirm order received (`COMPLETED`) & record ledger |
| Customer - Reviews | `POST` | `/api/products/{product}/reviews` | Auth (`session.api`) | Submit review for a `COMPLETED` purchase item |
| Payments | `GET` | `/api/payments/{id}` | Auth (`session.api`) | Payment detail & sandbox method instructions |
| Payments | `POST` | `/api/payments/{id}/simulate` | Auth (Local/Testing) | Simulate sandbox payment settlement by order owner |
| Payments | `POST` | `/api/webhooks/payments/{provider}` | Public (HMAC Signature) | Inbound payment status callback webhook |
| Customer - Other | `GET` | `/api/notifications` | Auth (`session.api`) | List latest 50 in-app notifications |
| Customer - Other | `PATCH` | `/api/notifications/read` | Auth (`session.api`) | Mark all notifications as read |
| Customer - Other | `POST` | `/api/support-tickets` | Auth (`session.api`) | Submit customer support report/ticket |
| Customer - Other | `POST` | `/api/seller/store-applications` | Auth (`session.api`) | Submit or resubmit store opening application |
| Seller | `GET` | `/api/seller/dashboard` | Seller (`ACTIVE`) | Store sales stats, products, orders, and ledger |
| Seller | `POST` | `/api/seller/products` | Seller (`ACTIVE`) | Create new product with at least 1 variant |
| Seller | `PATCH` | `/api/seller/products/{id}` | Seller (`ACTIVE`) | Update store product & variants |
| Seller | `DELETE` | `/api/seller/products/{id}` | Seller (`ACTIVE`) | Archive product (`status = ARCHIVED`) |
| Seller | `PATCH` | `/api/seller/inventory/{id}` | Seller (`ACTIVE`) | Update product variant stock with audit log |
| Seller | `PATCH` | `/api/seller/orders/{id}/status` | Seller (`ACTIVE`) | Advance order status (`PROCESSING` → `READY_TO_SHIP` → `SHIPPED`) |
| Seller | `PATCH` | `/api/seller/orders/{id}/reject` | Seller (`ACTIVE`) | Reject & refund new (`PAID`) order |
| Seller | `PATCH` | `/api/seller/store` | Seller (`ACTIVE`) | Update store operational profile |
| Seller | `POST` | `/api/seller/uploads` | Seller (`ACTIVE`) | Upload product image to public storage |
| Seller | `GET` | `/api/seller/reports/sales` | Seller (`ACTIVE`) | Store sales report (JSON or CSV export) |
| Admin | `GET` | `/api/admin/dashboard` | Admin | GMV stats, all stores, users, products, orders, vouchers, audit & tickets |
| Admin | `PATCH` | `/api/admin/stores/{id}/status` | Admin | Change store status (`ACTIVE`, `REJECTED`, `SUSPENDED`) & commission |
| Admin | `GET` | `/api/admin/stores/{id}/document` | Admin | Download private store verification document |
| Admin | `PATCH` | `/api/admin/users/{id}` | Admin | Activate/deactivate non-admin user account |
| Admin | `PATCH` | `/api/admin/products/{id}` | Admin | Hide/unhide product (`hidden`) |
| Admin | `PATCH` | `/api/admin/commission` | Admin | Update global platform commission rate (%) |
| Admin | `POST` | `/api/admin/categories` | Admin | Create new product category |
| Admin | `PATCH` | `/api/admin/categories/{id}` | Admin | Update product category |
| Admin | `POST` | `/api/admin/vouchers` | Admin | Create new promotional voucher |
| Admin | `PATCH` | `/api/admin/vouchers/{id}` | Admin | Update promotional voucher |
| Admin | `PATCH` | `/api/admin/reviews/{id}` | Admin | Moderate (`hidden`) review & recalculate product rating |
| Admin | `PATCH` | `/api/admin/tickets/{id}` | Admin | Update support ticket status |
| Admin | `PATCH` | `/api/admin/seller-orders/{id}/refund` | Admin | Process full refund for 1 seller order before shipment |

---

## 5. Endpoint Details by Module

### 5.1 System Health & Public Media

> **Framework Note:** In addition to `/api` routes, Laravel provides a built-in healthcheck endpoint at `GET /up` (configured in `backend/bootstrap/app.php`) that returns an HTTP `200` page/status when the application is running.

#### 1. `GET /api/health`
- **Description & Business Behavior:** Checks whether the ShopSphere API service is active and responding (also used by the Docker healthcheck in `compose.yaml`).
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Success Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "ShopSphere API"
}
```
- **Error Responses:**
  - `429 Too Many Requests`: Exceeded `120` requests/minute.
- **Example `curl`:**
```bash
curl -X GET http://localhost:8000/api/health
```

#### 2. `GET /api/media/{name}`
- **Description & Business Behavior:** Serves product images or store logos/banners stored on the `public` disk (`storage/app/public/products/{name}`). Filenames are strictly validated with regex `/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/` to prevent path traversal.
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Path Parameters:**

| Name | Type | Required | Rules / Description |
| :--- | :--- | :--- | :--- |
| `name` | string | Yes | Image filename with `.jpg`, `.jpeg`, `.png`, or `.webp` extension (alphanumeric characters, `-`, `_`). |

- **Success Response (`200 OK`):** Binary image file stream with `Content-Type` matching the file extension.
- **Error Responses:**
  - `404 Not Found`: Filename format does not match regex or file not found on `public` disk.
  - `429 Too Many Requests`: Rate limit exceeded.
- **Example `curl`:**
```bash
curl -X GET http://localhost:8000/api/media/contoh_produk.jpg --output produk.jpg
```

---

### 5.2 Authentication & Account Management

#### 1. `POST /api/auth/register`
- **Description & Business Behavior:** Registers a new account with default role `customer` (mass assignment is prevented via `$fillable` on the `User` model). Automatically hashes the password, dispatches a verification email notification via queue (`QueuedVerifyEmail`), and immediately issues a session token in `api_tokens` and the `shopsphere_session` cookie.
- **Access / Authentication:** Public (`throttle:3,1,registration`), subject to `ApiOrigin` middleware (requires `Origin: FRONTEND_URL` header).
- **Special Request Headers:** `Origin: http://localhost:3100` (matching `FRONTEND_URL`).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | Yes | `string`, `max:100` | User's full name |
| `email` | string | Yes | `email`, `unique:users`, `max:255` | Unique user email address |
| `password` | string | Yes | `confirmed`, min `8` chars, must contain letters & numbers | Account password |
| `password_confirmation` | string | Yes | Must match `password` | Password confirmation |

```json
{
  "name": "Budi Santoso",
  "email": "budi@example.com",
  "password": "Password123",
  "password_confirmation": "Password123"
}
```
- **Success Response (`200 OK`):** Returns the `user` object (without `password`/`remember_token`, with `store: null` relation) and sets header `Set-Cookie: shopsphere_session=...; HttpOnly; SameSite=Strict`.
```json
{
  "user": {
    "id": 9,
    "name": "Budi Santoso",
    "email": "budi@example.com",
    "email_verified_at": null,
    "role": "customer",
    "phone": null,
    "avatar": null,
    "active": true,
    "created_at": "2026-11-27T07:30:00.000000Z",
    "updated_at": "2026-11-27T07:30:00.000000Z",
    "store": null
  }
}
```
- **Error Responses:**
  - `403 Forbidden`: `Origin` header does not match `FRONTEND_URL`.
  - `422 Unprocessable Content`: Validation failed (email already registered, weak password, etc.).
  - `429 Too Many Requests`: Exceeded 3 requests/minute.
- **Example `curl`:**
```bash
curl -i -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3100" \
  -c cookies.txt \
  -d '{"name":"Budi Santoso","email":"budi@example.com","password":"Password123","password_confirmation":"Password123"}'
```

#### 2. `POST /api/auth/login`
- **Description & Business Behavior:** Verifies email, password, and ensures `user.active === true`. If valid, creates a new token in `api_tokens` (valid for 7 days) and sets the `shopsphere_session` cookie.
- **Access / Authentication:** Public (`throttle:5,1,auth`), subject to `ApiOrigin`.
- **Special Request Headers:** `Origin: http://localhost:3100`.
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `email` | string | Yes | `required`, `email` | Registered email |
| `password` | string | Yes | `required`, `string` | Account password |

```json
{
  "email": "customer@shopsphere.test",
  "password": "DemoPassword123"
}
```
- **Success Response (`200 OK`):** Returns the `user` object with `store` and sets the `shopsphere_session` cookie.
```json
{
  "user": {
    "id": 2,
    "name": "Dimas Pratama",
    "email": "customer@shopsphere.test",
    "email_verified_at": "2026-11-20T07:00:00.000000Z",
    "role": "customer",
    "phone": "081234567890",
    "avatar": null,
    "active": true,
    "created_at": "2026-11-20T07:00:00.000000Z",
    "updated_at": "2026-11-20T07:00:00.000000Z",
    "store": null
  }
}
```
- **Error Responses:**
  - `403 Forbidden`: `Origin` header not allowed.
  - `422 Unprocessable Content`: Invalid credentials or inactive account (`"Email atau kata sandi salah."`).
  - `429 Too Many Requests`: Exceeded 5 attempts/minute.
- **Example `curl`:**
```bash
curl -i -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3100" \
  -c cookies.txt \
  -d '{"email":"customer@shopsphere.test","password":"DemoPassword123"}'
```

#### 3. `POST /api/auth/logout`
- **Description & Business Behavior:** Deletes the currently used session token from `api_tokens` and sends instructions to clear the `shopsphere_session` cookie.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:** None.
- **Success Response (`200 OK`):**
```json
{
  "message": "Berhasil keluar."
}
```
- **Error Responses:**
  - `401 Unauthorized`: Invalid/expired session.
  - `403 Forbidden`: `Origin` not allowed (when using cookie).
- **Example `curl`:**
```bash
curl -X POST http://localhost:8000/api/auth/logout \
  -H "Origin: http://localhost:3100" \
  -b cookies.txt
```

#### 4. `POST /api/auth/forgot-password`
- **Description & Business Behavior:** Sends an email containing a password reset link (`{FRONTEND_URL}/reset-password?token=...&email=...`) via queue (`QueuedResetPassword`). Always returns a generic message even if the email is not registered to prevent account enumeration.
- **Access / Authentication:** Public (`throttle:3,1,registration`), subject to `ApiOrigin`.
- **Special Request Headers:** `Origin: http://localhost:3100`.
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `email` | string | Yes | `required`, `email` | Account email to reset |

```json
{
  "email": "customer@shopsphere.test"
}
```
- **Success Response (`200 OK`):**
```json
{
  "message": "Jika email terdaftar, tautan reset telah dikirim."
}
```
- **Error Responses:**
  - `403 Forbidden`: `Origin` not allowed.
  - `422 Unprocessable Content`: Invalid email format.
  - `429 Too Many Requests`: Exceeded 3 requests/minute.

#### 5. `POST /api/auth/reset-password`
- **Description & Business Behavior:** Validates the password reset token, updates password & `remember_token`, and revokes **all** active session tokens for the user in `api_tokens`.
- **Access / Authentication:** Public (`throttle:5,1,auth`), subject to `ApiOrigin`.
- **Special Request Headers:** `Origin: http://localhost:3100`.
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `email` | string | Yes | `required`, `email` | Account email |
| `token` | string | Yes | `required`, `string` | Reset token from email |
| `password` | string | Yes | `confirmed`, min `8` chars, letters & numbers required | New password |
| `password_confirmation` | string | Yes | Must match `password` | New password confirmation |

```json
{
  "email": "customer@shopsphere.test",
  "token": "ab12cd34...",
  "password": "NewPassword123",
  "password_confirmation": "NewPassword123"
}
```
- **Success Response (`200 OK`):**
```json
{
  "message": "Kata sandi diperbarui. Silakan masuk."
}
```
- **Error Responses:**
  - `403 Forbidden`: `Origin` not allowed.
  - `422 Unprocessable Content`: Invalid/expired token, wrong email, or password validation failed.
  - `429 Too Many Requests`: Exceeded 5 attempts/minute.

#### 6. `GET /api/auth/verify-email/{id}/{hash}`
- **Description & Business Behavior:** Verifies the URL signature (`temporarySignedRoute` valid for 60 minutes) and matches `sha1(user.email)` with `{hash}`. If valid, marks the email as verified (`email_verified_at`) and redirects the browser to `{FRONTEND_URL}/akun?verified=1`.
- **Access / Authentication:** Public (Laravel signed URL, `throttle:120,1,api`).
- **Path Parameters:**

| Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | integer | Yes | User ID |
| `hash` | string | Yes | SHA-1 hash of user's email address |

- **Query Parameters:** `expires` and `signature` (automatically generated by `URL::temporarySignedRoute`).
- **Success Response (`302 Found`):** Redirects to `{FRONTEND_URL}/akun?verified=1`.
- **Error Responses:**
  - `403 Forbidden`: Invalid/expired URL signature or email hash mismatch.
  - `404 Not Found`: User ID not found.

#### 7. `POST /api/auth/resend-verification`
- **Description & Business Behavior:** Resends the verification email via queue if the current user's email is not yet verified (`! hasVerifiedEmail()`).
- **Access / Authentication:** Authenticated (`session.api`), `throttle:3,1,registration`.
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:** None.
- **Success Response (`200 OK`):**
```json
{
  "message": "Tautan verifikasi dikirim ke email Anda."
}
```
- **Error Responses:** `401`, `403` (Origin), `429` (exceeded 3 requests/minute).

#### 8. `GET /api/me`
- **Description & Business Behavior:** Retrieves the currently logged-in user profile, `store` relation (without `document_path`, with `has_document` attribute), and `sandbox` boolean (`PAYMENT_SANDBOX`).
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):**
```json
{
  "user": {
    "id": 2,
    "name": "Dimas Pratama",
    "email": "customer@shopsphere.test",
    "email_verified_at": "2026-11-20T07:00:00.000000Z",
    "role": "customer",
    "phone": "081234567890",
    "avatar": null,
    "active": true,
    "created_at": "2026-11-20T07:00:00.000000Z",
    "updated_at": "2026-11-20T07:00:00.000000Z",
    "store": null
  },
  "sandbox": true
}
```
- **Error Responses:** `401 Unauthorized`.

#### 9. `PATCH /api/me`
- **Description & Business Behavior:** Updates the active user's name, phone number, and avatar URL. Avatar only allows the `https` protocol.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | Yes | `required`, `string`, `max:100` | User display name |
| `phone` | string/null | No | `nullable`, `string`, `max:30` | Phone number |
| `avatar` | string/null | No | `nullable`, `url:https`, `max:2048` | HTTPS avatar image URL |

```json
{
  "name": "Dimas P.",
  "phone": "081299988877",
  "avatar": "https://example.com/avatar.jpg"
}
```
- **Success Response (`200 OK`):** Returns `{"user": { ... }}` with `store` relation.
- **Error Responses:** `401`, `403` (Origin), `422` (validation failed).

---

### 5.3 Public Catalog

#### 1. `GET /api/categories`
- **Description & Business Behavior:** Retrieves all product categories along with `products_count`, which only counts products with `status = 'ACTIVE'`, `hidden = false`, and belonging to stores with `status = 'ACTIVE'`.
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Success Response (`200 OK`):**
```json
[
  {
    "id": 1,
    "name": "Elektronik",
    "slug": "elektronik",
    "icon": "headphones",
    "created_at": "2026-11-20T07:00:00.000000Z",
    "updated_at": "2026-11-20T07:00:00.000000Z",
    "products_count": 3
  }
]
```
- **Error Responses:** `429 Too Many Requests`.

#### 2. `GET /api/products`
- **Description & Business Behavior:** Lists public products with fixed pagination of 12 items per page. Products with `status !== 'ACTIVE'`, `hidden === true`, or belonging to non-`ACTIVE` stores are excluded.
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Query Parameters:**

| Name | Type | Required | Validation / Values | Description |
| :--- | :--- | :--- | :--- | :--- |
| `q` | string | No | `max:100` | Search keyword on `name` or `description` |
| `category` | string | No | `max:80` | Filter by category `slug` |
| `store` | integer | No | `integer` | Filter by `store_id` |
| `min_price` | integer | No | `integer`, `min:0` | Minimum price bound (`price >= min_price`) |
| `max_price` | integer | No | `integer`, `min:0` | Maximum price bound (`price <= max_price`) |
| `rating` | number | No | `numeric`, `between:0,5` | Minimum rating filter (`rating >= rating`) |
| `sort` | string | No | `recommended` (default), `price_asc`, `price_desc`, `newest`, `rating` | Sort order (secondary sort is always `id asc`) |
| `page` | integer | No | `integer`, `min:1` | Pagination page number |

- **Success Response (`200 OK`):** Laravel pagination object (`per_page: 12`) where each item includes `store`, `category`, and `variants` relations.
- **Error Responses:** `422 Unprocessable Content` (invalid filter/sort parameter), `429 Too Many Requests`.
- **Example `curl`:**
```bash
curl -X GET "http://localhost:8000/api/products?category=elektronik&sort=price_asc&page=1"
```

#### 3. `GET /api/products/{slug}`
- **Description & Business Behavior:** Retrieves details of a single public product by `slug`, loading `store`, `category`, `variants`, and non-hidden `reviews` (`hidden = false`) with `user` summary (`id`, `name`, `avatar`).
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Path Parameters:**

| Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `slug` | string | Yes | Unique product slug |

- **Success Response (`200 OK`):** Full `Product` object with `store`, `category`, `variants`, and `reviews` relations.
- **Error Responses:** `404 Not Found` (slug does not exist, product is inactive/hidden, or store is inactive), `429`.

#### 4. `GET /api/stores`
- **Description & Business Behavior:** Retrieves all `ACTIVE` stores along with `products_count` (`ACTIVE` and `hidden = false` products). The `document_path` field is hidden; `has_document` attribute is included.
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Success Response (`200 OK`):** Array of `Store` objects.
- **Error Responses:** `429`.

#### 5. `GET /api/stores/{slug}`
- **Description & Business Behavior:** Retrieves the public profile of a single `ACTIVE` store by `slug`, with `products_count` (total store product relations) without exposing `document_path`.
- **Access / Authentication:** Public (`throttle:120,1,api`).
- **Path Parameters:**

| Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `slug` | string | Yes | Unique store slug |

- **Success Response (`200 OK`):** `Store` object.
- **Error Responses:** `404 Not Found` (store not found or status is not `ACTIVE`), `429`.

---

### 5.4 Customer Addresses, Cart & Wishlist

#### 1. `GET /api/me/addresses`
- **Description & Business Behavior:** Retrieves all shipping addresses belonging to the active user, ordered with `is_default = true` first.
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):** Array of `Address` objects.
- **Error Responses:** `401 Unauthorized`.

#### 2. `POST /api/me/addresses` & `PATCH /api/me/addresses/{id}`
- **Description & Business Behavior:** Adds a new address (`POST`) or updates an existing owned address (`PATCH`). Uses a database transaction with user row locking (`lockForUpdate`). If `is_default: true`, all previous addresses belonging to the user are automatically set to `is_default: false`.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters (`PATCH` only):** `id` (integer, owned address ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `label` | string | Yes | `required`, `string`, `max:50` | Address label (e.g., `Rumah`, `Kantor`) |
| `recipient` | string | Yes | `required`, `string`, `max:100` | Recipient name |
| `phone` | string | Yes | `required`, `string`, `max:25` | Recipient phone number |
| `province` | string | Yes | `required`, `string`, `max:100` | Province |
| `city` | string | Yes | `required`, `string`, `max:100` | City/Regency (used for shipping calculation) |
| `district` | string | Yes | `required`, `string`, `max:100` | District |
| `postal_code` | string | Yes | `required`, `digits:5` | 5-digit postal code |
| `detail` | string | Yes | `required`, `string`, `max:1000` | Full street address (street, RT/RW, landmarks) |
| `is_default` | boolean | No | `boolean` | Set as default address |

```json
{
  "label": "Kantor",
  "recipient": "Dimas Pratama",
  "phone": "081234567890",
  "province": "DKI Jakarta",
  "city": "Jakarta",
  "district": "Setiabudi",
  "postal_code": "12920",
  "detail": "Jl. Jenderal Sudirman Kav. 52",
  "is_default": true
}
```
- **Success Response:** `201 Created` (on `POST` new address) or `200 OK` (on `PATCH`) containing the `Address` object.
- **Error Responses:** `401`, `403` (Origin), `404` (address ID not owned by user on `PATCH`), `422`.

#### 3. `DELETE /api/me/addresses/{id}`
- **Description & Business Behavior:** Deletes an address owned by the active user.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, address ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Success Response (`200 OK`):**
```json
{
  "message": "Alamat dihapus."
}
```
- **Error Responses:** `401`, `403` (Origin), `404` (address not owned by user).

#### 4. `GET /api/cart`
- **Description & Business Behavior:** Retrieves all items in the user's cart along with `variant.product.store` relations. The cart does not reserve stock.
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):** Array of `CartItem` objects with `variant.product.store` relations.
- **Error Responses:** `401 Unauthorized`.

#### 5. `POST /api/cart/items`
- **Description & Business Behavior:** Adds a product variant to the cart (or increments quantity if the variant is already in the cart). Ensures the product is `ACTIVE`, not `hidden`, and store is `ACTIVE`, and that total quantity does not exceed available stock or the `99` cap. Stores the latest `unit_price` snapshot from the variant and returns the full updated cart.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `variant_id` | integer | Yes | `required`, `integer`, `exists:product_variants,id` | Product variant ID |
| `quantity` | integer | Yes | `required`, `integer`, `min:1`, `max:99` | Quantity to add |

```json
{
  "variant_id": 1,
  "quantity": 2
}
```
- **Success Response (`200 OK`):** Array of all latest `CartItem`s belonging to the user.
- **Error Responses:** `401`, `403` (Origin), `422` (product unavailable / insufficient stock / exceeds 99).
- **Example `curl`:**
```bash
curl -X POST http://localhost:8000/api/cart/items \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3100" \
  -b cookies.txt \
  -d '{"variant_id":1,"quantity":2}'
```

#### 6. `PATCH /api/cart/items/{id}`
- **Description & Business Behavior:** Updates the quantity of an owned cart item and refreshes `unit_price` to the current variant price. Returns the full updated cart.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `CartItem` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `quantity` | integer | Yes | `required`, `integer`, `min:1`, `max:99` | New quantity |

- **Success Response (`200 OK`):** Array of all latest `CartItem`s belonging to the user.
- **Error Responses:** `401`, `403` (Origin), `404` (item not owned by user), `422` (insufficient stock / validation failed).

#### 7. `DELETE /api/cart/items/{id}`
- **Description & Business Behavior:** Removes one item from the user's cart and returns the updated cart contents.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `CartItem` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Success Response (`200 OK`):** Array of remaining `CartItem`s belonging to the user.
- **Error Responses:** `401`, `403` (Origin), `404` (item not owned by user).

#### 8. `GET /api/wishlist`
- **Description & Business Behavior:** Retrieves the list of products saved in the user's wishlist along with `store`, `variants`, and `category` relations.
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):** Array of `Product` objects.
- **Error Responses:** `401`.

#### 9. `POST /api/wishlist/items`
- **Description & Business Behavior:** Toggles wishlist: if `product_id` is already in the wishlist, it is removed; if not, it is added. Returns the updated wishlist.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `product_id` | integer | Yes | `required`, `integer`, `exists:products,id` | Product ID |

- **Success Response (`200 OK`):** Array of `Product` objects in the updated wishlist.
- **Error Responses:** `401`, `403` (Origin), `422` (`product_id` does not exist).

---

### 5.5 Checkout, Orders & Customer Reviews

#### 1. `POST /api/checkout/quote`
- **Description & Business Behavior:** Calculates a checkout summary from the current cart grouped by store (`groups`), computes simulated shipping (`DemoShipping`: Rp12,000/kg if store city matches destination city, or Rp18,000/kg if different, plus Rp15,000 for `express` service), validates stock availability & store/product status, validates voucher quota/period/minimum spend (without deducting stock or locking quota), and flags whether variant prices changed compared to when added to cart (`price_changed`).
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `address_id` | integer | Yes | `required`, `integer` (must belong to user) | Shipping address ID |
| `voucher` | string/null | No | `nullable`, `string`, `max:50` | Voucher code (case-insensitive) |
| `shipping` | object/null | No | `nullable`, `array`; value per key: `regular` or `express` | Map `{ "<store_id>": "regular" \| "express" }`, default `regular` |

```json
{
  "address_id": 1,
  "shipping": {
    "1": "regular",
    "2": "express"
  },
  "voucher": "SPHERE10"
}
```
- **Success Response (`200 OK`):**
```json
{
  "groups": [
    {
      "store": { "id": 1, "name": "Nusa Tech", "city": "Jakarta" },
      "items": [
        {
          "cart_id": 5,
          "variant_id": 1,
          "product_id": 1,
          "name": "Headphone Wireless",
          "sku": "SS-0001-ORI",
          "variant": { "Model": "Original" },
          "variant_name": "Original",
          "image": "/products/1.jpg",
          "quantity": 1,
          "unit_price": 500000,
          "price_changed": false
        }
      ],
      "subtotal": 500000,
      "weight": 500,
      "service": "regular",
      "shipping": 12000
    }
  ],
  "address": { "id": 1, "label": "Rumah", "city": "Jakarta" },
  "subtotal": 500000,
  "shipping_total": 12000,
  "discount": 50000,
  "total": 462000,
  "voucher_id": 1,
  "shipping_mode": "simulasi"
}
```
- **Error Responses:**
  - `401`, `403` (Origin).
  - `404 Not Found`: `address_id` not found or not owned by user.
  - `422 Unprocessable Content`: Empty cart, stock/product unavailable, invalid shipping service, or voucher inactive/expired/out of quota/minimum spend not met.

#### 2. `POST /api/checkout`
- **Description & Business Behavior:** Executes checkout atomically (`DB::transaction` with ordered locking on user and product variants):
  1. Requires an email-verified account (`hasVerifiedEmail()`).
  2. Checks idempotency using the `Idempotency-Key` header unique per user; if an order with the same key already exists, immediately returns that order (`200 OK`) without deducting stock again.
  3. Recalculates the quote with `lockForUpdate()` and compares `total` against `expected_total` (if different, rejects with `409 Conflict`).
  4. Creates 1 `Order` (`parent_orders`) with a **30-minute** payment deadline (`expires_at`), 1 `SellerOrder` per store (including proportional `discount` allocation, snapshot commission rate per store or global default `5%`, `commission = floor(subtotal * rate / 100)`, `net_income = subtotal - commission`), `OrderItem` snapshots, and 1 `Payment` (`PENDING`).
  5. Deducts `product_variants` stock, reserves the voucher in `voucher_redemptions` (`RESERVED`), clears `cart_items`, and writes `audit_logs` and `marketplace_notifications`.
- **Access / Authentication:** Authenticated (`session.api`) + verified email (`email_verified_at !== null`), `throttle:20,1,checkout`.
- **Special Request Headers:**
  - `Origin: http://localhost:3100` (when using cookie)
  - `Idempotency-Key` (**Required**): string matching `/^[a-zA-Z0-9_-]{8,80}$/` (8–80 alphanumeric characters, `_`, `-`).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `address_id` | integer | Yes | `required`, `integer` | User's shipping address ID |
| `voucher` | string/null | No | `nullable`, `string`, `max:50` | Voucher code |
| `shipping` | object/null | No | `nullable`, `array`; values `regular` / `express` | Courier service selection per `store_id` |
| `method` | string | Yes | `required`, `in:virtual_account,qris,bank_transfer` | Payment method |
| `expected_total` | integer | Yes | `required`, `integer`, `min:1` | Final total from `POST /api/checkout/quote` |

```json
{
  "address_id": 1,
  "shipping": { "1": "regular" },
  "voucher": "SPHERE10",
  "method": "virtual_account",
  "expected_total": 462000
}
```
- **Success Response:** `201 Created` (new order) or `200 OK` (idempotent retry with the same `Idempotency-Key`), containing the full `Order` object with `seller_orders.items`, `seller_orders.store`, and `payment` relations.
- **Error Responses:**
  - `401 Unauthorized`
  - `403 Forbidden`: `Origin` rejected or email not verified (`"Verifikasi email Anda sebelum checkout."`).
  - `404 Not Found`: `address_id` not owned by user.
  - `409 Conflict`: `expected_total` does not match server calculation (`"Harga berubah. Periksa ringkasan checkout terbaru."`).
  - `422 Unprocessable Content`: Missing/malformed `Idempotency-Key`, body validation failed, empty cart, out of stock, or invalid voucher.
  - `429 Too Many Requests`: Exceeded 20 requests/minute.
- **Example `curl`:**
```bash
curl -X POST http://localhost:8000/api/checkout \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3100" \
  -H "Idempotency-Key: chk-20261127-0001" \
  -b cookies.txt \
  -d '{"address_id":1,"shipping":{"1":"regular"},"method":"virtual_account","expected_total":462000}'
```

#### 3. `GET /api/orders`
- **Description & Business Behavior:** Runs `CheckoutService::expire()` first to release stock/vouchers from `AWAITING_PAYMENT` orders past `expires_at`, then returns all `Order`s belonging to the user (newest first) with `seller_orders.items.review`, `seller_orders.store`, and `payment`.
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):** Array of `Order` objects.
- **Error Responses:** `401`.

#### 4. `GET /api/orders/{id}`
- **Description & Business Behavior:** Retrieves details of a single `Order` belonging to the active user with `seller_orders.items.review`, `seller_orders.store`, and `payment`.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `parent_orders` ID).
- **Success Response (`200 OK`):** `Order` object.
- **Error Responses:** `401`, `404` (order does not exist or belongs to another user).

#### 5. `POST /api/orders/{id}/cancel`
- **Description & Business Behavior:** Cancels an owned order whose payment status is still `PENDING`. Calls `CheckoutService::release()` to restore variant stock, sets `seller_orders` to `CANCELLED`, `payment` to `FAILED`, `parent_order` to `CANCELLED`, releases voucher reservation (`RELEASED`), and writes an audit log.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `parent_orders` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:500` | Cancellation reason |

- **Success Response (`200 OK`):** Updated `Order` object with `seller_orders.items.review`, `seller_orders.store`, and `payment` relations.
- **Error Responses:** `401`, `403` (Origin), `404` (not owned by user), `422` (payment is not `PENDING` or invalid `reason`).

#### 6. `POST /api/seller-orders/{id}/complete`
- **Description & Business Behavior:** Customer confirms that the package for one `SellerOrder` has been received. Only valid if `SellerOrder` has status `SHIPPED` or `DELIVERED` and `parent_order` is owned by the user. Side effects: sets `SellerOrder` status to `COMPLETED`, appends a `history` entry, creates two `LedgerEntry` rows (`SALE` for `+subtotal` and `COMMISSION` for `-commission`), updates aggregate `parent_order` status, writes an audit log, and sends a notification to the seller.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `seller_orders` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:** None.
- **Success Response (`200 OK`):** Updated `SellerOrder` object.
- **Error Responses:** `401`, `403` (Origin), `404` (order not owned by user), `422` (`"Pesanan belum dikirim."`).

#### 7. `POST /api/products/{product}/reviews`
- **Description & Business Behavior:** Submits a review for a purchased product. Verifies that `order_item_id` belongs to `product`, `parent_order` belongs to the active user, `seller_order.status === 'COMPLETED'`, and the item has not been reviewed yet. Once saved, recalculates average `rating` and `review_count` on `products` (counting only reviews with `hidden = false`).
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:**

| Name | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `product` | integer | Yes | Product ID (`products.id`) |

- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `order_item_id` | integer | Yes | `required`, `integer` | Line item ID on completed order |
| `rating` | integer | Yes | `required`, `integer`, `between:1,5` | Star rating 1–5 |
| `comment` | string | Yes | `required`, `string`, `min:5`, `max:2000` | Review text |

- **Success Response (`201 Created`):** Newly created `Review` object.
- **Error Responses:**
  - `401`, `403` (Origin, or not a verified `COMPLETED` purchase).
  - `404 Not Found`: `order_item_id` / `product` mismatch.
  - `422 Unprocessable Content`: Product/item already reviewed (`"Produk sudah diulas."`) or input validation failed.

---

### 5.6 Payments & Webhooks

#### 1. `GET /api/payments/{id}`
- **Description & Business Behavior:** Retrieves details of an owned `Payment` along with sandbox payment instructions (`SandboxPayment::instructions`) and the `sandbox` flag.
- **Access / Authentication:** Authenticated (`session.api`).
- **Path Parameters:** `id` (integer, `payments` ID).
- **Success Response (`200 OK`):**
```json
{
  "payment": {
    "id": 1,
    "parent_order_id": 1,
    "reference": "PAY-ABCDEF1234567890",
    "method": "virtual_account",
    "status": "PENDING",
    "amount": 462000,
    "refunded_amount": 0,
    "paid_at": null,
    "created_at": "2026-11-27T07:30:00.000000Z",
    "updated_at": "2026-11-27T07:30:00.000000Z"
  },
  "instructions": {
    "provider": "sandbox",
    "reference": "PAY-ABCDEF1234567890",
    "amount": 462000,
    "message": "Simulasi lokal. Tidak menerima uang nyata.",
    "methods": ["virtual_account", "qris", "bank_transfer"]
  },
  "sandbox": true
}
```
- **Error Responses:** `401`, `404` (payment does not exist or `parent_order` not owned by user).

#### 2. `POST /api/payments/{id}/simulate`
- **Description & Business Behavior:** Local simulation endpoint to settle an owned `Payment` instantly. Only active when `PAYMENT_SANDBOX=true` **and** `APP_ENV` is `local` or `testing`. Internally constructs an HMAC-SHA256-signed `PAID` event payload and forwards it to `PaymentController::webhook()`.
- **Access / Authentication:** Authenticated (`session.api`), only active in `local`/`testing` with `sandbox` enabled.
- **Path Parameters:** `id` (integer, `payments` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:** None.
- **Success Response (`200 OK`):** Updated `Payment` object (`status: "PAID"` or `"EXPIRED"` if past `expires_at`).
- **Error Responses:** `401`, `403` (Origin), `404` (sandbox disabled/production env or not order owner), `422` (amount mismatch).

#### 3. `POST /api/webhooks/payments/{provider}`
- **Description & Business Behavior:** Receives payment status webhook notifications. Currently only accepts `{provider} = "sandbox"` when `PAYMENT_SANDBOX=true` and `APP_ENV` is `local` or `testing`.
  - Verifies the HMAC-SHA256 signature (`X-Payment-Signature`) against the raw request body using `PAYMENT_WEBHOOK_SECRET` (minimum 32 characters).
  - Rejects if `amount` does not equal `payment.amount` (`422`).
  - Idempotent by `event_id` in `payment_events`: if `event_id` was already processed for the same payment & payload hash, immediately returns `Payment` (`200 OK`); if payload/payment differs, rejects with `409 Conflict`.
  - If `payment.status !== 'PENDING'`, terminal status is not changed.
  - If current time is past `order.expires_at`, releases the order as `EXPIRED` and returns `Payment` (`EXPIRED`) without reviving stock.
  - If `status === 'PAID'` and still within expiration: updates `payment`, `parent_order`, and all `seller_orders` to `PAID`, updates `voucher_redemptions` to `CONSUMED`, increments `products.sold`, sends notifications to buyer & each seller, and writes `audit_logs`. If `FAILED`/`EXPIRED`, releases stock and voucher reservations.
- **Access / Authentication:** Public (bypasses `ApiOrigin` check), authenticated via `X-Payment-Signature` header.
- **Path Parameters:** `provider` (string, currently only `sandbox`).
- **Special Request Headers:**
  - `X-Payment-Signature`: hex HMAC-SHA256 string of the raw JSON body using `PAYMENT_WEBHOOK_SECRET`.
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `event_id` | string | Yes | `required`, `string`, `max:100` | Unique event ID from provider |
| `reference` | string | Yes | `required`, `string`, `max:100` | Payment reference (`PAY-...`) |
| `amount` | integer | Yes | `required`, `integer`, `min:1` | Payment amount (must equal `payment.amount`) |
| `status` | string | Yes | `required`, `in:PAID,FAILED,EXPIRED` | Payment result status |

```json
{
  "event_id": "sandbox-evt-001",
  "reference": "PAY-ABCDEF1234567890",
  "amount": 462000,
  "status": "PAID"
}
```
- **Success Response (`200 OK`):** Updated `Payment` object.
- **Error Responses:**
  - `401 Unauthorized`: Invalid `X-Payment-Signature` header (`"Signature tidak valid."`).
  - `404 Not Found`: Provider is not `sandbox`, sandbox disabled, env is not `local`/`testing`, or `reference` not found.
  - `409 Conflict`: `event_id` already used with a different payload or payment (`"Event ID telah digunakan."`).
  - `422 Unprocessable Content`: `amount` mismatch (`"Nominal pembayaran tidak sesuai."`) or field validation failed.
- **Example `curl`:**
```bash
curl -X POST http://localhost:8000/api/webhooks/payments/sandbox \
  -H "Content-Type: application/json" \
  -H "X-Payment-Signature: <hmac_sha256_hex>" \
  -d '{"event_id":"sandbox-evt-001","reference":"PAY-ABCDEF1234567890","amount":462000,"status":"PAID"}'
```

---

### 5.7 Notifications, Support Tickets & Store Applications

#### 1. `GET /api/notifications`
- **Description & Business Behavior:** Retrieves up to 50 latest in-app notifications (`marketplace_notifications`) belonging to the active user.
- **Access / Authentication:** Authenticated (`session.api`).
- **Success Response (`200 OK`):** Array of objects from `marketplace_notifications` (`id`, `user_id`, `title`, `message`, `read_at`, `created_at`, `updated_at`).
- **Error Responses:** `401`.

#### 2. `PATCH /api/notifications/read`
- **Description & Business Behavior:** Marks all notifications belonging to the active user as read (`read_at = now()`).
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Success Response (`200 OK`):**
```json
{
  "message": "Notifikasi dibaca."
}
```
- **Error Responses:** `401`, `403` (Origin).

#### 3. `POST /api/support-tickets`
- **Description & Business Behavior:** Creates a support ticket/report for the admin team (`support_tickets` with default status `OPEN`). If `parent_order_id` is provided, the system verifies that the order belongs to the active user.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `subject` | string | Yes | `required`, `string`, `max:150` | Report subject |
| `message` | string | Yes | `required`, `string`, `min:10`, `max:3000` | Complaint/report details |
| `parent_order_id` | integer/null | No | `nullable`, `integer` (must be user's order) | Related order ID (optional) |

- **Success Response (`200 OK`):**
```json
{
  "id": 12,
  "message": "Laporan diterima. Tim kami akan meninjau."
}
```
- **Error Responses:** `401`, `403` (Origin), `404` (`parent_order_id` not owned by user), `422`.

#### 4. `POST /api/seller/store-applications`
- **Description & Business Behavior:** Submits a new store opening application (or resubmits if the previous store status was `REJECTED` or `DRAFT`). Verification documents are stored privately on the `local` disk (`storage/app/private/verification`), while optional `logo` and `banner` are stored on the `public` disk (`storage/app/public/products`) with URLs `/api/media/<filename>`. Sets store status to `PENDING_REVIEW` and writes audit log `store.applied`.
- **Access / Authentication:** Authenticated (`session.api`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie), `Content-Type: multipart/form-data`.
- **Request Body (`multipart/form-data`):**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | Yes | `required`, `string`, `max:100`, unique in `stores` | Store name |
| `description` | string | Yes | `required`, `string`, `min:20`, `max:2000` | Store description |
| `city` | string | Yes | `required`, `string`, `max:100` | Store shipping origin city |
| `address` | string | Yes | `required`, `string`, `max:1000` | Full store address |
| `phone` | string | Yes | `required`, `string`, `max:25` | Store phone number |
| `document` | file | Yes | `required`, `file`, `mimes:pdf,jpg,jpeg,png`, `max:5120` (5 MB) | Store legality/verification document |
| `logo` | file | No | `nullable`, `image`, `mimes:jpg,jpeg,png,webp`, `max:5120` | Store logo |
| `banner` | file | No | `nullable`, `image`, `mimes:jpg,jpeg,png,webp`, `max:5120` | Store banner |

- **Success Response:** `201 Created` (new application) or `200 OK` (resubmission from `REJECTED`/`DRAFT`), returning the `Store` object (without `document_path`, with `has_document: true`).
- **Error Responses:** `401`, `403` (Origin), `422` (already has a store with status `PENDING_REVIEW`, `ACTIVE`, or `SUSPENDED`, or file validation failed).

---

### 5.8 Seller Portal

All endpoints in this module require the `session.api:seller` middleware (user owns a store with `status === 'ACTIVE'`).

#### 1. `GET /api/seller/dashboard`
- **Description & Business Behavior:** Returns the seller portal summary: `store` profile, `products` list (with `variants` & `category`), `orders` list (`SellerOrder` with `items`), `ledger` history (`LedgerEntry`), and aggregate `stats` (`revenue`, `commission`, `net_income` from orders excluding `AWAITING_PAYMENT`/`CANCELLED`/`REFUNDED`, `available_balance` from `LedgerEntry` sum, `active_products`, and `low_stock` for products with total variant stock `< 10`).
- **Access / Authentication:** Seller (`session.api:seller`).
- **Success Response (`200 OK`):**
```json
{
  "store": { "...": "..." },
  "products": [ ... ],
  "orders": [ ... ],
  "ledger": [ ... ],
  "stats": {
    "revenue": 1500000,
    "commission": 75000,
    "net_income": 1425000,
    "available_balance": 1425000,
    "active_products": 4,
    "low_stock": 1
  }
}
```
- **Error Responses:** `401`, `403` (`"Toko aktif diperlukan."`).

#### 2. `POST /api/seller/products` & `PATCH /api/seller/products/{id}`
- **Description & Business Behavior:** Creates a new product (`POST`) or updates an owned store product (`PATCH`). Must include at least 1 variant (`1–30` variants). When editing a product, all previously created variant `id`s must be included in the `variants` array (existing variants cannot be removed from the array to preserve transaction references; archive the product to stop selling). The base product price (`product.price`) is automatically set to the lowest variant price (`min(variants.*.price)`). Writes audit log `product.saved`.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Path Parameters (`PATCH` only):** `id` (integer, owned store product ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | Yes | `required`, `string`, `max:160` | Product name |
| `description` | string | Yes | `required`, `string`, `min:20`, `max:10000` | Product description |
| `category_id` | integer | Yes | `required`, `integer`, `exists:categories,id` | Category ID |
| `brand` | string/null | No | `nullable`, `string`, `max:100` | Product brand |
| `weight` | integer | Yes | `required`, `integer`, `min:1`, `max:100000` | Weight in grams |
| `price` | integer | Yes | `required`, `integer`, `min:100`, `max:1000000000` | Reference price (overwritten by min variant price) |
| `original_price` | integer/null | No | `nullable`, `integer`, `min:100`, `max:1000000000` | Strikethrough/pre-discount price |
| `images` | array | Yes | `required`, `array`, `min:1`, `max:8` | Array of product photo URLs |
| `images.*` | string | Yes | `max:2048`; starts with `/products/`, `/api/media/`, or valid `https://` URL | Individual photo URL |
| `status` | string | Yes | `required`, `in:DRAFT,ACTIVE,OUT_OF_STOCK,ARCHIVED` | Product publication status |
| `variants` | array | Yes | `required`, `array`, `min:1`, `max:30` | Product variant list |
| `variants.*.id` | integer/null | No (required for existing variants on `PATCH`) | `nullable`, `integer` | Existing variant ID |
| `variants.*.name` | string | Yes | `required`, `string`, `max:100` | Variant name (e.g., `Hitam / L`) |
| `variants.*.sku` | string | Yes | `required`, `string`, `max:100`, `distinct`, globally unique in `product_variants` | Unique SKU code |
| `variants.*.price` | integer | Yes | `required`, `integer`, `min:100`, `max:1000000000` | Variant price (IDR) |
| `variants.*.stock` | integer | Yes | `required`, `integer`, `min:0`, `max:1000000` | Available stock |
| `variants.*.options` | object/null | No | `nullable`, `array` | Attribute pairs (e.g., `{"Warna": "Hitam"}`) |

- **Success Response:** `201 Created` (`POST`) or `200 OK` (`PATCH`), returning the `Product` object with `variants` and `category` relations.
- **Error Responses:** `401`, `403`, `404` (product/variant not owned by store), `422` (duplicate SKU, existing variant omitted, invalid/non-HTTPS photo URL, etc.).

#### 3. `DELETE /api/seller/products/{id}`
- **Description & Business Behavior:** Archives an owned store product by setting `status` to `ARCHIVED` (soft archival without deleting database rows so transaction history remains intact) and writes audit log `product.archived`.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Path Parameters:** `id` (integer, owned store product ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Success Response (`200 OK`):** `Product` object with `status: "ARCHIVED"`.
- **Error Responses:** `401`, `403`, `404`.

#### 4. `PATCH /api/seller/inventory/{id}`
- **Description & Business Behavior:** Updates stock for one owned store product variant using `lockForUpdate()` and records the stock change (`before` and `after`) in `audit_logs`.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Path Parameters:** `id` (integer, `product_variants` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `stock` | integer | Yes | `required`, `integer`, `min:0`, `max:1000000` | Updated stock quantity |

- **Success Response (`200 OK`):** Updated `ProductVariant` object.
- **Error Responses:** `401`, `403`, `404` (variant not owned by store), `422`.

#### 5. `PATCH /api/seller/orders/{id}/status`
- **Description & Business Behavior:** Advances fulfillment status of an owned `SellerOrder` in strict sequence:
  `PAID` → `PROCESSING` → `READY_TO_SHIP` → `SHIPPED`.
  Specifically when transitioning to `SHIPPED`, `tracking_number` is required. Updates `history`, updates aggregate `parent_order` status, writes an audit log, and sends an in-app notification to the buyer.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Path Parameters:** `id` (integer, `seller_orders` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `status` | string | Yes | `required`, `in:PROCESSING,READY_TO_SHIP,SHIPPED` | Target status in sequence |
| `tracking_number` | string/null | Required when `SHIPPED` | `nullable`, `string`, `max:100` | Shipping tracking number |

- **Success Response (`200 OK`):** Updated `SellerOrder` object.
- **Error Responses:** `401`, `403`, `404` (order not owned by store), `422` (skipped/disallowed status transition or missing tracking number on `SHIPPED`).

#### 6. `PATCH /api/seller/orders/{id}/reject`
- **Description & Business Behavior:** Seller rejects a new order (owned `SellerOrder` with status `PAID`, or `REFUNDED` for idempotency) and immediately processes a full refund for that `SellerOrder` via `RefundService`.
  - Refund amount = `subtotal + shipping - discount` (order discount allocation).
  - Restores variant stock and decrements `products.sold`, sets `SellerOrder` status to `REFUNDED`, updates `payment.refunded_amount` & payment status (`REFUNDED` or `PARTIALLY_REFUNDED`), aggregates `parent_order` status, writes an audit log, and notifies the buyer.
  - Only runs when `PAYMENT_SANDBOX=true` in `local` or `testing` environments.
- **Access / Authentication:** Seller (`session.api:seller`), `throttle:20,1,refund`.
- **Path Parameters:** `id` (integer, `seller_orders` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:1000` | Order rejection reason |

- **Success Response (`200 OK`):** Refund data object (`payment_id`, `seller_order_id`, `user_id`, `reference`, `amount`, `reason`, `status`, `created_at`, `updated_at`).
- **Error Responses:** `401`, `403`, `404` (order not owned by store), `422` (`"Penolakan hanya untuk pesanan baru."` or validation failed), `429` (rate limit), `503` (`"Adapter refund live belum dikonfigurasi."`).

#### 7. `PATCH /api/seller/store`
- **Description & Business Behavior:** Updates store operational information (`description`, `city`, `address`, `phone`) and writes audit log `store.updated`.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `description` | string | Yes | `required`, `string`, `min:20`, `max:2000` | Store description |
| `city` | string | Yes | `required`, `string`, `max:100` | Store city |
| `address` | string | Yes | `required`, `string`, `max:1000` | Store address |
| `phone` | string | Yes | `required`, `string`, `max:25` | Store phone |

- **Success Response (`200 OK`):** Updated `Store` object.
- **Error Responses:** `401`, `403`, `422`.

#### 8. `POST /api/seller/uploads`
- **Description & Business Behavior:** Uploads a single product image to the `public` disk (`storage/app/public/products`) and returns the relative URL `/api/media/<filename>` for use in `POST/PATCH /api/seller/products` payloads.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie), `Content-Type: multipart/form-data`.
- **Request Body (`multipart/form-data`):**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `image` | file | Yes | `required`, `image`, `mimes:jpg,jpeg,png,webp`, `max:5120` (5 MB) | Product image file |

- **Success Response (`200 OK`):**
```json
{
  "url": "/api/media/AbCdEf123456.webp"
}
```
- **Error Responses:** `401`, `403`, `422` (unsupported file format / exceeds 5 MB).

#### 9. `GET /api/seller/reports/sales`
- **Description & Business Behavior:** Retrieves a summary report of store `SellerOrder`s (`number`, `status`, `subtotal`, `commission`, `net_income`, `created_at`) filtered by date & status. If `download=1` (or truthy boolean) is provided, downloads a CSV file `laporan-penjualan.csv`.
- **Access / Authentication:** Seller (`session.api:seller`).
- **Query Parameters:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `from` | string (date) | No | `nullable`, `date` | Start date filter (`created_at >= from`) |
| `to` | string (date) | No | `nullable`, `date`, `after_or_equal:from` | End date filter (`created_at <= to`) |
| `status` | string | No | `nullable`, `string`, `max:30` | Filter `SellerOrder` status |
| `download` | boolean | No | `1`/`true` for CSV | If true, response is a CSV file download |

- **Success Response (`200 OK`):**
  - Default: JSON array of `{ "number", "status", "subtotal", "commission", "net_income", "created_at" }` objects.
  - With `download=1`: Download stream `laporan-penjualan.csv` (`Content-Type: text/csv`) with column headers `Pesanan,Status,Subtotal,Komisi,Pendapatan bersih,Tanggal`.
- **Error Responses:** `401`, `403`, `422` (invalid date format).

---

### 5.9 Administrator (Admin Panel)

All endpoints in this module require the `session.api:admin` middleware (`$user->role === 'admin'`).

#### 1. `GET /api/admin/dashboard`
- **Description & Business Behavior:** Retrieves comprehensive admin panel data: `stats` (`gmv` from `PAID`/`PARTIALLY_REFUNDED` payments minus `refunded_amount`, total `orders`, `customers` [total `users` rows], active `stores`, `pending_stores`, total non-cancelled/non-refunded `commission`), all `stores` (with `user:id,name,email`), `users`, `products`, `orders`, `vouchers`, `audit_logs` (max 100 latest), `tickets`, `reviews`, and current global `commission_rate`.
- **Access / Authentication:** Admin (`session.api:admin`).
- **Success Response (`200 OK`):** JSON object containing keys `stats`, `stores`, `users`, `products`, `orders`, `vouchers`, `audit_logs`, `tickets`, `reviews`, and `commission_rate`.
- **Error Responses:** `401`, `403` (`"Akses administrator diperlukan."`).

#### 2. `PATCH /api/admin/stores/{id}/status`
- **Description & Business Behavior:** Approves, rejects, or suspends a store, and optionally sets a store-specific `commission_rate` override. A store in `PENDING_REVIEW` cannot be changed directly to `SUSPENDED` (`422`). Writes `audit_logs` (`admin.store_status`) and notifies the store owner.
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, store ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `status` | string | Yes | `required`, `in:ACTIVE,REJECTED,SUSPENDED` | New store status |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:1000` | Reason for status change (required for audit) |
| `commission_rate` | integer/null | No | `nullable`, `integer`, `between:0,100` | Store commission percentage override (0–100%) |

- **Success Response (`200 OK`):** Updated `Store` object.
- **Error Responses:** `401`, `403`, `404`, `422` (`"Tinjau pengajuan terlebih dahulu."` or validation failed).

#### 3. `GET /api/admin/stores/{id}/document`
- **Description & Business Behavior:** Downloads the store verification document file from private storage (`disk('local')`) and logs the access in `audit_logs` (`admin.document_viewed`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, store ID).
- **Success Response (`200 OK`):** Verification document file download stream.
- **Error Responses:** `401`, `403`, `404` (store does not exist or `document_path` not found on `local` disk).

#### 4. `PATCH /api/admin/users/{id}`
- **Description & Business Behavior:** Activates or deactivates a non-admin user account. `admin` accounts are rejected (`422`). If `active = false`, all tokens in `api_tokens` belonging to that user are immediately deleted. Writes `audit_logs` (`admin.user_status`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, user ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `active` | boolean | Yes | `required`, `boolean` | User active status |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:500` | Moderation action reason |

- **Success Response (`200 OK`):** Updated `User` object.
- **Error Responses:** `401`, `403`, `404`, `422` (`"Akun admin tidak dapat dinonaktifkan dari menu ini."` or validation failed).

#### 5. `PATCH /api/admin/products/{id}`
- **Description & Business Behavior:** Moderates product visibility (`hidden`) from the public catalog and writes `audit_logs` (`admin.product_moderated`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, product ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `hidden` | boolean | Yes | `required`, `boolean` | Hide (`true`) or show (`false`) |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:500` | Moderation reason |

- **Success Response (`200 OK`):** Updated `Product` object.
- **Error Responses:** `401`, `403`, `404`, `422`.

#### 6. `PATCH /api/admin/commission`
- **Description & Business Behavior:** Sets the global platform commission rate in the `settings` table (`key = 'commission_rate'`). Does not alter commission rates on previously created orders. Writes `audit_logs` (`admin.commission_updated`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `rate` | integer | Yes | `required`, `integer`, `between:0,100` | New global commission percentage (0–100) |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:500` | Reason for rate change |

- **Success Response (`200 OK`):** `{"rate": <integer>, "reason": "<string>"}`.
- **Error Responses:** `401`, `403`, `422`.

#### 7. `POST /api/admin/categories` & `PATCH /api/admin/categories/{id}`
- **Description & Business Behavior:** Creates a new category (`POST`) or updates a category (`PATCH`), automatically generates `slug` from `name`, and writes `audit_logs` (`admin.category_saved`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters (`PATCH` only):** `id` (integer, category ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `name` | string | Yes | `required`, `string`, `max:80` | Category name |
| `icon` | string | Yes | `required`, `string`, `max:40` | UI icon name (e.g., `headphones`, `shirt`) |

- **Success Response:** `201 Created` (`POST`) or `200 OK` (`PATCH`), containing the `Category` object.
- **Error Responses:** `401`, `403`, `404` (`PATCH`), `422`.

#### 8. `POST /api/admin/vouchers` & `PATCH /api/admin/vouchers/{id}`
- **Description & Business Behavior:** Creates (`POST`) or updates (`PATCH`) a marketplace promotional voucher. Voucher codes are automatically stored in uppercase (`strtoupper`). If `type === 'percent'`, `value` is capped at `100`. Writes `audit_logs` (`admin.voucher_saved`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters (`PATCH` only):** `id` (integer, voucher ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `code` | string | Yes | `required`, `alpha_dash`, `max:50`, unique in `vouchers.code` | Voucher code |
| `type` | string | Yes | `required`, `in:percent,fixed` | Discount type (`percent` or `fixed` IDR) |
| `value` | integer | Yes | `required`, `integer`, `min:1`, `max:100000000` (max `100` if `percent`) | Discount value |
| `min_spend` | integer | Yes | `required`, `integer`, `min:0` | Minimum spend subtotal (IDR) |
| `max_discount` | integer | Yes | `required`, `integer`, `min:1` | Maximum discount cap (IDR) |
| `quota` | integer | Yes | `required`, `integer`, `min:1` | Total usage quota |
| `per_user` | integer | Yes | `required`, `integer`, `min:1` | Usage limit per account |
| `starts_at` | string (date) | Yes | `required`, `date` | Start date/time |
| `ends_at` | string (date) | Yes | `required`, `date`, `after:starts_at` | End date/time |
| `active` | boolean | Yes | `required`, `boolean` | Voucher active status |

- **Success Response:** `201 Created` (`POST`) or `200 OK` (`PATCH`), containing the `Voucher` object.
- **Error Responses:** `401`, `403`, `404` (`PATCH`), `422`.

#### 9. `PATCH /api/admin/reviews/{id}`
- **Description & Business Behavior:** Hides or unhides a customer review (`hidden`), then recalculates `rating` (defaults to `0` if no visible reviews remain) and `review_count` on the related product inside a database transaction. Writes `audit_logs` (`admin.review_moderated`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, review ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `hidden` | boolean | Yes | `required`, `boolean` | Hide (`true`) or show (`false`) |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:500` | Moderation reason |

- **Success Response (`200 OK`):** Updated `Review` object.
- **Error Responses:** `401`, `403`, `404`, `422`.

#### 10. `PATCH /api/admin/tickets/{id}`
- **Description & Business Behavior:** Updates a customer support ticket status in `support_tickets` and writes `audit_logs` (`admin.ticket_updated`).
- **Access / Authentication:** Admin (`session.api:admin`).
- **Path Parameters:** `id` (integer, ticket ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `status` | string | Yes | `required`, `in:OPEN,IN_REVIEW,RESOLVED` | New ticket status |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:1000` | Handling note/reason |

- **Success Response (`200 OK`):** `{"status": "<string>", "reason": "<string>"}`.
- **Error Responses:** `401`, `403`, `404`, `422`.

#### 11. `PATCH /api/admin/seller-orders/{id}/refund`
- **Description & Business Behavior:** Processes a full refund for one `SellerOrder` before shipment (`status` in `PAID`, `PROCESSING`, or `READY_TO_SHIP`; and `payment.status` in `PAID` or `PARTIALLY_REFUNDED`). Idempotent by `seller_order_id` in the `refunds` table. Restores variant stock, decrements `products.sold`, updates `payment.refunded_amount` & payment status (`REFUNDED`/`PARTIALLY_REFUNDED`), aggregates `parent_order` status, writes an audit log, and notifies the buyer. Only runs in `sandbox` mode on `local`/`testing` environments.
- **Access / Authentication:** Admin (`session.api:admin`), `throttle:20,1,refund`.
- **Path Parameters:** `id` (integer, `seller_orders` ID).
- **Special Request Headers:** `Origin: http://localhost:3100` (when using cookie).
- **Request Body:**

| Name | Type | Required | Validation / Rules | Description |
| :--- | :--- | :--- | :--- | :--- |
| `reason` | string | Yes | `required`, `string`, `min:5`, `max:1000` | Refund reason |

- **Success Response (`200 OK`):** Refund data object (`payment_id`, `seller_order_id`, `user_id`, `reference`, `amount`, `reason`, `status`, `created_at`, `updated_at`).
- **Error Responses:** `401`, `403`, `404`, `422` (`"Refund hanya tersedia sebelum pengiriman. Ajukan laporan untuk pesanan lainnya."`), `429` (rate limit), `503` (`"Adapter refund live belum dikonfigurasi."`).
- **Example `curl`:**
```bash
curl -X PATCH http://localhost:8000/api/admin/seller-orders/10/refund \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3100" \
  -b cookies.txt \
  -d '{"reason":"Pembeli membatalkan sebelum barang dikirim."}'
```

---

## 6. Real-Time / WebSocket / SSE / Webhooks

- **WebSocket / SSE / Broadcast:** **None.** This API uses **HTTP REST** only. Although `backend/.env.example` includes Laravel's default `BROADCAST_CONNECTION=log` variable, the codebase does not define `routes/channels.php`, broadcast events, Laravel Echo, or a WebSocket server. In-app notifications (`GET /api/notifications`) are accessed via HTTP polling.
- **Inbound Webhook (Payment Callback):**
  - Endpoint: `POST /api/webhooks/payments/{provider}` (supports `provider = sandbox` in `local` and `testing` environments when `PAYMENT_SANDBOX=true`).
  - Security: `X-Payment-Signature` header containing the hex HMAC-SHA256 of the raw request body computed with `PAYMENT_WEBHOOK_SECRET` (minimum 32 characters).
  - Payload: `{"event_id": "<string>", "reference": "<PAY-...>", "amount": <int>, "status": "PAID|FAILED|EXPIRED"}`.
  - Idempotency: Stored in the `payment_events` table (unique `event_id` + `payload_hash`).

---

## 7. Rate Limiting, Security & Operational Notes

1. **Rate Limiting (per `throttle` middleware bucket):**
   - **Public & General API (`throttle:120,1,api`):** Maximum `120` requests/minute (covers all endpoints in the main `/api/*` group).
   - **Login & Password Reset (`throttle:5,1,auth`):** Maximum `5` requests/minute on `POST /api/auth/login` and `POST /api/auth/reset-password` (plus Laravel's built-in `60`-second password reset broker throttle in `config/auth.php`).
   - **Registration & Recovery/Verification (`throttle:3,1,registration`):** Maximum `3` requests/minute on `POST /api/auth/register`, `POST /api/auth/forgot-password`, and `POST /api/auth/resend-verification`.
   - **Checkout (`throttle:20,1,checkout`):** Maximum `20` requests/minute on `POST /api/checkout`.
   - **Refund (`throttle:20,1,refund`):** Maximum `20` requests/minute on `PATCH /api/seller/orders/{id}/reject` and `PATCH /api/admin/seller-orders/{id}/refund` (both routes are defined outside the `throttle:120,1,api` group).
2. **Origin & Cookie Security:**
   - `ApiOrigin` (active on the entire `api` group) and `ApiSession` middlewares reject any mutation (non-GET/HEAD/OPTIONS) without a Bearer token and outside `/api/webhooks/*` if the `Origin` header does not match `FRONTEND_URL` (`http://localhost:3100` in Docker).
   - The `shopsphere_session` cookie is set with `HttpOnly` and `SameSite=Strict`, and `AUTH_COOKIE_SECURE=true` is recommended when running over production HTTPS.
   - Store verification documents are stored on the `local` disk (`storage/app/private/verification`) and cannot be accessed via public URLs.
3. **File Upload Limits:**
   - Laravel application validation: maximum `5120` KB (`5 MB`) for store documents (`pdf, jpg, jpeg, png`), store logos/banners (`jpg, jpeg, png, webp`), and product images (`jpg, jpeg, png, webp`).
   - PHP configuration in `backend/Dockerfile`: `upload_max_filesize=6M` and `post_max_size=8M`.
4. **Pagination & Query Limits:**
   - `GET /api/products`: fixed `12` items per page (`paginate(12)`).
   - `GET /api/notifications`: limited to `50` latest items (`limit(50)`).
   - `GET /api/admin/dashboard`: `audit_logs` limited to `100` latest entries (`limit(100)`).
5. **Scheduled Tasks (Scheduler) & Stock Reservation:**
   - Checkout reserves variant stock and voucher quota for **30 minutes** (`config('shopsphere.reservation_minutes')`).
   - Artisan command `orders:expire` is scheduled to run every minute (`withoutOverlapping()`) in `backend/routes/console.php` to idempotently release expired reservations.
