# ShopSphere - Multi-Vendor E-Commerce Marketplace

![Project Banner](screenshots/banner.webp)

![Project Type](https://img.shields.io/badge/Project_Type-Full--Stack-blue)
![Primary Language](https://img.shields.io/badge/Primary_Language-TypeScript_%2F_PHP-blue)
![Framework](https://img.shields.io/badge/Framework-Next.js_%2F_Laravel-orange)
![Runtime / Platform](https://img.shields.io/badge/Runtime_%2F_Platform-Node.js_%2F_PHP-green)
![Package Manager](https://img.shields.io/badge/Package_Manager-npm_%2F_Composer-red)
![Build Tool](https://img.shields.io/badge/Build_Tool-Next.js_%2F_Vite-purple)
![Database](https://img.shields.io/badge/Database-MySQL-informational)
![Project Status](https://img.shields.io/badge/Project_Status-Production--Ready-success)
![Project Year](https://img.shields.io/badge/Project_Year-2026-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Project Overview

ShopSphere is a full-stack multi-vendor e-commerce marketplace platform designed to unify cross-store shopping, order fulfillment, and marketplace governance within a single transactional ecosystem. Customers can browse verified local stores, compare product variants, combine items from multiple vendors into one shopping cart, apply platform-wide promotional vouchers, and complete checkout in a single payment transaction while the backend automatically splits the order into independent per-store fulfillment pipelines. For sellers and administrators, ShopSphere provides dedicated operational workspaces featuring inventory and SKU management, immutable financial ledger accounting, store verification document review, commission rate governance, and comprehensive audit logging.

## Key Features

- **Cross-Store Catalog & Variant Discovery**: Search, filter by category, price range, and minimum rating, sort listings, and inspect multi-variant products across active verified stores.
- **Unified Multi-Vendor Cart & Checkout**: Combine items from multiple independent stores into a single cart with real-time per-store shipping rate quotes (`regular` and `express`) and voucher quota validation.
- **Atomic Order Splitting & Stock Reservation**: Checkout creates one parent order and splits line items into per-store `seller_orders` with `SELECT ... FOR UPDATE` pessimistic row locking, `Idempotency-Key` enforcement, price-change guards (`409` on mismatch), and a 30-minute stock reservation window.
- **Automated Reservation Expiry Scheduler**: Background Laravel scheduler (`orders:expire`) runs every minute to release expired unpaid checkouts, restore variant stock, and release reserved voucher redemptions exactly once.
- **HMAC-Signed Payment Webhooks & Controlled Refunds**: Verifies sandbox payment callbacks via `HMAC-SHA256` signatures (`X-Payment-Signature`), enforces idempotent `payment_events` tracking, and supports full pre-shipment seller-order refunds with proportional voucher discount allocation.
- **Immutable Seller Ledger & Commission Snapshots**: Locks the active global or store-specific commission rate onto each `seller_order` at checkout and records immutable `SALE` and `COMMISSION` entries in `ledger_entries` upon customer order completion.
- **Seller Center Portal**: Provides active vendors with KPI revenue analytics, order status progression (`PAID` -> `PROCESSING` -> `READY_TO_SHIP` -> `SHIPPED`), tracking number assignment, product/SKU CRUD, image upload, and CSV sales report exports.
- **Admin Operations Center**: Equips marketplace administrators with store KYC verification and private document downloads, user activation/deactivation, product and verified-review moderation, voucher/category/commission management, support ticket resolution, and an immutable activity audit log.

## Tech Stack

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| Frontend Framework | Next.js (App Router) | Server-rendered and client-interactive storefront, BFF proxy, Seller Center, and Admin Center |
| UI Library | React & TypeScript | Strongly typed component architecture across customer, seller, and admin portals |
| Styling & Icons | Tailwind CSS & Lucide React | Utility-first styling system and consistent vector iconography |
| Backend Framework | Laravel (PHP) | REST API routing, validation, transactional business services, notifications, and task scheduling |
| Database | MySQL | Primary relational persistence with InnoDB row-level pessimistic locking (`lockForUpdate`) |
| Test Database | SQLite (In-Memory) & MySQL | Fast isolated feature tests via PHPUnit and real concurrency race testing via `pcntl_fork` |
| Authentication | Custom SHA-256 Token Sessions | `HttpOnly` `SameSite=Strict` session cookies (`shopsphere_session`), Bearer tokens, and Origin CSRF checks |
| Queue & Scheduler | Laravel Database Queue & Cron | Asynchronous verification/reset email delivery and minute-level expired order release |
| Email Testing | Mailpit | Local SMTP capture server and web inbox for email verification and password reset flows |
| Containerization | Docker & Docker Compose | Multi-container orchestration for MySQL, Laravel API, queue worker, scheduler, Next.js, and Mailpit |

## Application Architecture

ShopSphere follows a decoupled client-backend architecture fronted by a same-origin Next.js Backend-for-Frontend (BFF) API proxy (`frontend/src/app/api/[...path]/route.ts`). Browser requests target the Next.js server, which forwards cookies, authorization headers, `Idempotency-Key`, and `X-Payment-Signature` headers internally to the Laravel 13 API container. Laravel processes requests through custom `ApiOrigin` and `ApiSession` middleware before delegating transactional workflows (`CheckoutService`, `PaymentService`, `RefundService`) to MySQL 8.4 with row-level locks, while database-backed queue workers and the scheduler handle asynchronous emails and reservation expiration alongside Mailpit.

```mermaid
flowchart LR
    Browser["Browser Client<br/>(Customer / Seller / Admin)"] -->|"Same-Origin HTTP + HttpOnly Cookie"| NextBFF["Next.js App Router &<br/>/api/[...path] Proxy"]
    NextBFF -->|"Internal HTTP (API_INTERNAL_URL)"| LaravelAPI["Laravel 13 REST API<br/>(ApiOrigin & ApiSession Middleware)"]
    LaravelAPI --> Services["Domain Services<br/>(CheckoutService / PaymentService / RefundService)"]
    Services -->|"InnoDB Transactions &<br/>SELECT ... FOR UPDATE"| MySQL[("MySQL 8.4<br/>Relational Database")]
    Services -->|"Local & Public Disks"| Storage["Local Verification Docs &<br/>Public Product Media"]
    LaravelAPI -->|"Dispatch Jobs"| QueueDB[("Database Queue &<br/>Scheduler")]
    QueueWorker["Laravel Queue Worker<br/>(queue:work)"] -->|"Consume Jobs"| QueueDB
    QueueWorker -->|"SMTP :1025"| Mailpit["Mailpit SMTP Inbox"]
    Scheduler["Laravel Scheduler<br/>(orders:expire)"] -->|"Release Unpaid Stock"| MySQL
```

## Screenshots / Preview

### 1. Storefront Homepage & Hero Section
![Storefront Homepage & Hero Section](screenshots/image1.webp)
The main landing page presents the ShopSphere editorial hero banner, quick category navigation bar, a copyable promotional voucher card (`SPHERE10`), marketplace trust highlights, and an interactive category discovery grid.

### 2. Product Catalog & Multi-Criteria Filter Explorer
![Product Catalog & Multi-Criteria Filter Explorer](screenshots/image2.webp)
The catalog view enables buyers to browse active marketplace listings with a left sidebar for category counts, minimum/maximum price bounds, and minimum rating filters alongside relevance/price sorting and quick-add cart actions.

### 3. Product Detail & Variant Selector
![Product Detail & Variant Selector](screenshots/image3.webp)
The product detail screen displays high-resolution imagery, verified store attribution, real-time variant stock availability (`Original`, `Premium`), quantity steppers, shipping origin and weight metadata, and tabbed product specifications with verified buyer reviews.

### 4. Verified Stores Directory
![Verified Stores Directory](screenshots/image4.webp)
The stores directory showcases approved local merchants across Indonesia (such as Nusa Tech, Langkah Studio, and Kopi Nusantara) with city badges, verified indicators, and direct links to each merchant's storefront.

### 5. Individual Storefront View
![Individual Storefront View](screenshots/image5.webp)
Each approved vendor receives a dedicated storefront page featuring a verified merchant banner, location metadata, store-scoped product count, and sidebar category and price filters.

### 6. Help Center & Customer Support Portal
![Help Center & Customer Support Portal](screenshots/image6.webp)
The Help Center pairs an interactive marketplace FAQ accordion with a contextual support ticket card that directs authenticated buyers to report order or shipping issues.

### 7. Help Center Expanded FAQ Accordion
![Help Center Expanded FAQ Accordion](screenshots/image7.webp)
Expanding an FAQ item reveals detailed operational explanations, such as how multi-vendor checkouts generate separate per-store shipments and tracking numbers.

### 8. Customer Account & Address Management
![Customer Account & Address Management](screenshots/image8.webp)
The authenticated customer profile hub surfaces email verification status, profile settings, saved shipping addresses with a default-address indicator, and transaction notifications.

### 9. Customer Multi-Vendor Order History
![Customer Multi-Vendor Order History](screenshots/image9.webp)
The customer orders page provides status filter tabs and breaks each parent order down into individual store sub-orders (`seller_orders`) with shipping costs, payment references, and order tracking actions.

### 10. Customer Wishlist Grid
![Customer Wishlist Grid](screenshots/image10.webp)
The wishlist page aggregates saved products across multiple stores in a responsive card grid, allowing shoppers to revisit items, compare prices, or add variants directly to the cart.

### 11. Cross-Store Shopping Cart
![Cross-Store Shopping Cart](screenshots/image11.webp)
The shopping cart automatically groups selected items by store (`Nusa Tech`, `Langkah Studio`, `Tepi Kota Supply`, `Putar Roda Workshop`) with per-item quantity adjustments and a sticky subtotal summary panel.

### 12. Multi-Vendor Checkout & Shipping Quote
![Multi-Vendor Checkout & Shipping Quote](screenshots/image12.webp)
The checkout view lets buyers select a shipping address, choose `Reguler` or `Express` shipping per vendor with live fee calculation, apply a promo voucher code, and place an order protected by a 30-minute stock reservation window.

### 13. Seller Center Overview Dashboard
![Seller Center Overview Dashboard](screenshots/image13.webp)
The Seller Center overview equips verified store owners with KPI cards (gross revenue, net income after commission, incoming orders, active products), an order pipeline bar chart, settled ledger balance, and featured product stock summaries.

### 14. Seller Product & SKU Catalog Management
![Seller Product & SKU Catalog Management](screenshots/image14.webp)
The seller product manager lists store inventory with SKU search, stock counters, publication status badges (`Aktif`, `Draft`, `Stok habis`), unit sales totals, and inline edit or archive actions.

### 15. Seller Order Fulfillment Queue
![Seller Order Fulfillment Queue](screenshots/image15.webp)
The seller orders workspace organizes incoming store sub-orders by fulfillment stage (`Baru`, `Diproses`, `Siap dikirim`, `Dikirim`, `Selesai`) and provides controlled status progression or pre-shipment rejection with automatic refund triggers.

### 16. Seller Sales Report & CSV Export
![Seller Sales Report & CSV Export](screenshots/image16.webp)
The sales report screen summarizes gross sales, net revenue, settled ledger balance, and marketplace commissions with date-range filtering and one-click CSV export (`Unduh CSV`).

### 17. Seller Public Storefront Preview
![Seller Public Storefront Preview](screenshots/image17.webp)
Sellers can jump directly from the Seller Center to inspect their live public storefront and verify how active listings and filters appear to customers.

### 18. Seller Account Profile & Real-Time Notifications
![Seller Account Profile & Real-Time Notifications](screenshots/image18.webp)
The vendor account view provides direct navigation to the Seller Dashboard alongside real-time notifications for newly verified order payments.

### 19. Admin Center Operations Dashboard
![Admin Center Operations Dashboard](screenshots/image19.webp)
The Admin Center overview aggregates platform-wide GMV, total orders, registered users, active stores, pending store verification requests, and total earned marketplace commission.

### 20. Admin Store Verification Queue
![Admin Store Verification Queue](screenshots/image20.webp)
Administrators inspect submitted store applications across lifecycle states (`Ditangguhkan`, `Draft`, `Menunggu verifikasi`, `Ditolak`, `Aktif`), download private verification documents, and approve, reject, or suspend stores with mandatory audit reasons.

### 21. Admin User Governance Console
![Admin User Governance Console](screenshots/image21.webp)
The user management panel lists marketplace accounts, roles, and active states, allowing administrators to deactivate non-admin accounts and immediately revoke all active session tokens.

### 22. Admin Product Moderation Console
![Admin Product Moderation Console](screenshots/image22.webp)
The product moderation table displays listings across all vendors with publication and visibility statuses, enabling administrators to hide or restore policy-violating items with audited reasons.

### 23. Admin Marketplace Transactions Monitor
![Admin Marketplace Transactions Monitor](screenshots/image23.webp)
The transactions ledger tracks every parent order across the marketplace, displaying involved store count, order fulfillment status, payment or partial-refund state, and total transaction value.

### 24. Admin Voucher & Promo Management
![Admin Voucher & Promo Management](screenshots/image24.webp)
The voucher manager enables administrators to create and edit percentage or fixed-amount promo codes with minimum spend thresholds, discount caps, total quotas, per-user limits, and active date windows.

### 25. Admin Product Category Manager
![Admin Product Category Manager](screenshots/image25.webp)
Administrators can create and update marketplace product categories, URL slugs, and icons while monitoring active product counts per category.

### 26. Admin Commission Rate Configuration
![Admin Commission Rate Configuration](screenshots/image26.webp)
The commission settings interface allows configuring both the global default marketplace commission rate and per-store custom overrides without altering historical order snapshots.

### 27. Admin Verified Review Moderation
![Admin Verified Review Moderation](screenshots/image27.webp)
The review moderation table displays verified-purchase customer ratings and comments, enabling administrators to toggle review visibility and automatically recalculate product average ratings.

### 28. Admin Customer Support Tickets
![Admin Customer Support Tickets](screenshots/image28.webp)
The support ticket queue enables administrators to track customer inquiries and order complaints (`OPEN`, `IN_REVIEW`, `RESOLVED`) and transition ticket statuses with recorded reasons.

### 29. Admin Immutable Audit Log
![Admin Immutable Audit Log](screenshots/image29.webp)
The audit log console displays the 100 most recent system and administrative actions, recording timestamps, actors, event identifiers (`checkout.released`, `admin.store_status`), target resources, and JSON detail payloads.

## Prerequisites

- Docker Desktop or Docker Engine with Docker Compose v2
- PowerShell 5.1+ or PowerShell 7+ (for `setup.ps1` automated initialization on Windows)
- Optional for local non-Docker development or test execution:
  - PHP 8.3+ (with `pdo_mysql` and `pcntl` extensions) & Composer 2
  - Node.js 24+ & npm

## Installation & Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/weztcy/ShopSphere-Multi-Vendor-E-Commerce-Marketplace.git
   cd "ShopSphere-Multi-Vendor-E-Commerce-Marketplace"
   ```

2. **Bootstrap environment secrets, containers, migrations, and seed data**
   Run the included setup script (generates cryptographic secrets in `.env`, builds and starts MySQL, Laravel API, queue worker, scheduler, Mailpit, and Next.js, runs `php artisan migrate --force` and `db:seed --force`, and creates local demo account notes in `AKUN_DEMO.md`):
   ```powershell
   ./setup.ps1
   ```

3. **Manual Docker Compose alternative** (if setting up `.env` manually instead of running `setup.ps1`)
   ```bash
   cp .env.example .env
   # Populate APP_KEY, DB_PASSWORD, MYSQL_ROOT_PASSWORD, PAYMENT_WEBHOOK_SECRET (32+ chars), and DEMO_PASSWORD in .env
   docker compose up -d --build database backend mail-testing
   docker compose exec -T backend php artisan migrate --force
   docker compose exec -T backend php artisan db:seed --force
   docker compose up -d --build
   ```

## Usage

Once all Docker Compose services are healthy, interact with the storefront, portals, and local email sandbox using the endpoints below.

1. **Access the Web Applications**
   - Storefront, Seller Center & Admin Center: `http://localhost:3100`
   - Backend REST API Healthcheck: `http://localhost:8000/api/health`
   - Mailpit Local SMTP Web UI: `http://localhost:8025`

2. **Sign In with Seeded Local Demo Accounts**
   Check the generated `AKUN_DEMO.md` file (or `DEMO_PASSWORD` in `.env`) for the seeded credentials:
   - Customer account: `customer@shopsphere.test`
   - Verified Seller account: `nusa-tech@shopsphere.test`
   - Administrator account: `admin@shopsphere.test`

3. **Stop or Inspect Running Services**
   ```bash
   docker compose ps
   docker compose logs -f backend queue-worker scheduler
   docker compose down
   ```

## Environment Variables

Root `.env` configuration is required by `compose.yaml` to inject cryptographic secrets, database credentials, and sandbox payment settings into the backend container. Never commit real secrets to version control.

| Variable | Description | Example |
| :--- | :--- | :--- |
| `APP_KEY` | Laravel 32-byte base64 encryption key | `base64:GENERATE_WITH_SETUP_SCRIPT` |
| `DB_PASSWORD` | Password for the `shopsphere` MySQL user | `GENERATE_WITH_SETUP_SCRIPT` |
| `MYSQL_ROOT_PASSWORD` | Root password for the MySQL 8.4 container | `GENERATE_WITH_SETUP_SCRIPT` |
| `PAYMENT_WEBHOOK_SECRET` | Minimum 32-character secret for `HMAC-SHA256` payment webhook verification | `GENERATE_WITH_SETUP_SCRIPT` |
| `DEMO_PASSWORD` | Password assigned to seeded demo accounts (`customer`, `seller`, `admin`) | `GENERATE_WITH_SETUP_SCRIPT` |
| `API_INTERNAL_URL` | Internal Docker URL used by the Next.js proxy to reach Laravel (set in `compose.yaml`) | `http://backend:8000` |

```dotenv
APP_KEY=base64:GENERATE_WITH_SETUP_SCRIPT
DB_PASSWORD=GENERATE_WITH_SETUP_SCRIPT
MYSQL_ROOT_PASSWORD=GENERATE_WITH_SETUP_SCRIPT
PAYMENT_WEBHOOK_SECRET=GENERATE_WITH_SETUP_SCRIPT
DEMO_PASSWORD=GENERATE_WITH_SETUP_SCRIPT
```

## API Documentation

ShopSphere exposes a JSON REST API under `/api` (accessible directly at `http://localhost:8000/api` or via the same-origin Next.js proxy at `http://localhost:3100/api`). Full endpoint schemas and payloads are documented in [API.md](API.md).

| Method | Endpoint | Description | Authentication |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Service health status check | Public |
| `GET` | `/api/products` | Paginated product catalog with search, category, store, price, and rating filters | Public |
| `GET` | `/api/products/{slug}` | Product detail with store, category, variants, and visible reviews | Public |
| `GET` | `/api/stores` & `/api/stores/{slug}` | List active stores or retrieve a specific active store profile | Public |
| `POST` | `/api/auth/register` | Register a customer account and issue `shopsphere_session` cookie | Public (Origin Check) |
| `POST` | `/api/auth/login` | Authenticate user credentials and issue `shopsphere_session` cookie | Public (Origin Check) |
| `POST` | `/api/cart/items` | Add variant quantity to the authenticated user's cart | Customer Session |
| `POST` | `/api/checkout/quote` | Compute store-grouped totals, shipping fees, and voucher discounts | Customer Session |
| `POST` | `/api/checkout` | Execute idempotent multi-store checkout with pessimistic stock reservation | Verified Customer + `Idempotency-Key` |
| `POST` | `/api/webhooks/payments/sandbox` | Verify HMAC-SHA256 webhook signature and settle payment events | `X-Payment-Signature` |
| `POST` | `/api/payments/{id}/simulate` | Trigger a local sandbox payment confirmation event | Customer Session (Sandbox) |
| `POST` | `/api/seller-orders/{id}/complete` | Confirm delivery and credit immutable `SALE` and `COMMISSION` ledger entries | Customer Session |
| `GET` | `/api/seller/dashboard` | Retrieve store products, sub-orders, ledger entries, and revenue stats | Active Seller (`session.api:seller`) |
| `PATCH` | `/api/seller/orders/{id}/status` | Advance seller order through `PROCESSING`, `READY_TO_SHIP`, and `SHIPPED` | Active Seller (`session.api:seller`) |
| `PATCH` | `/api/seller/orders/{id}/reject` | Reject a paid pre-shipment order and execute an atomic full refund | Active Seller (`session.api:seller`) |
| `GET` | `/api/admin/dashboard` | Retrieve platform GMV, pending store applications, users, vouchers, and audit logs | Admin (`session.api:admin`) |
| `PATCH` | `/api/admin/stores/{id}/status` | Approve, reject, or suspend a store with a required audit reason | Admin (`session.api:admin`) |
| `PATCH` | `/api/admin/seller-orders/{id}/refund` | Issue a controlled full refund for an unshipped seller order | Admin (`session.api:admin`) |

Example idempotent checkout request and response:

```json
POST /api/checkout
Headers:
  Content-Type: application/json
  Origin: http://localhost:3100
  Idempotency-Key: chk-9f2a1b4c-8821

{
  "address_id": 1,
  "method": "virtual_account",
  "voucher": "SPHERE10",
  "shipping": {
    "1": "regular",
    "2": "express"
  },
  "expected_total": 1825000
}
```

```json
200 OK
{
  "id": 42,
  "number": "SS-261127-A1B2C3D4",
  "status": "AWAITING_PAYMENT",
  "subtotal": 1800000,
  "shipping_total": 39000,
  "discount": 14000,
  "total": 1825000,
  "seller_orders": [
    {
      "id": 81,
      "number": "SS-261127-A1B2C3D4-1",
      "status": "AWAITING_PAYMENT",
      "shipping_service": "regular",
      "commission_rate": 5
    }
  ],
  "payment": {
    "id": 42,
    "reference": "PAY-9X8Y7Z6W5V4U3T2S",
    "method": "virtual_account",
    "status": "PENDING",
    "amount": 1825000
  }
}
```

## Database Configuration

ShopSphere uses MySQL 8.4 in Docker (`compose.yaml`) for runtime transactional safety and row-level pessimistic locking (`lockForUpdate()`), while `backend/phpunit.xml` configures an in-memory SQLite database for rapid feature testing. Schema migrations define 21+ domain tables including `users`, `api_tokens`, `stores`, `products`, `product_variants`, `parent_orders`, `seller_orders`, `order_items`, `payments`, `payment_events`, `refunds`, `vouchers`, `voucher_redemptions`, `ledger_entries`, `reviews`, `audit_logs`, `marketplace_notifications`, and `support_tickets`.

1. **Run schema migrations inside the backend container**
   ```bash
   docker compose exec -T backend php artisan migrate --force
   ```

2. **Seed demo marketplace data (categories, 30+ stores, products, vouchers, orders, and tickets)**
   ```bash
   docker compose exec -T backend php artisan db:seed --force
   ```

3. **Manually trigger expired reservation cleanup**
   ```bash
   docker compose exec -T backend php artisan orders:expire
   ```

## Authentication & Authorization

Authentication is implemented via a custom stateless-hash token session middleware (`App\Http\Middleware\ApiSession`) combined with strict origin verification (`App\Http\Middleware\ApiOrigin`):

- **Hashed Session Tokens**: Login and registration generate a 64-character random token whose `SHA-256` digest is stored in `api_tokens` with a 7-day expiration.
- **HttpOnly SameSite=Strict Cookies**: Browsers receive the token exclusively via the `shopsphere_session` `HttpOnly`, `SameSite=Strict` cookie (never exposed in JSON response bodies). Bearer token authentication is also supported for API test clients.
- **Origin CSRF Protection**: Mutating cookie-authenticated requests (`POST`, `PATCH`, `DELETE`) must match the configured `FRONTEND_URL` `Origin` header, rejecting foreign origins with HTTP `403`.
- **Role-Based Access Control (RBAC)**:
  - `customer`: Standard authenticated user (must have verified email `email_verified_at` to execute `/api/checkout`).
  - `seller` (`session.api:seller`): Requires an associated store with `status = 'ACTIVE'` verified by an administrator.
  - `admin` (`session.api:admin`): Requires `users.role === 'admin'`; all sensitive administrative mutations mandate a reason string and emit an `audit_logs` record.
- **Session Revocation**: Password resets (`POST /api/auth/reset-password`) and admin user deactivation (`PATCH /api/admin/users/{id}`) purge all entries for that user from `api_tokens`.

## Testing

The repository includes an automated PHPUnit feature test suite covering security, idempotency, state machines, and refund accounting (`backend/tests/Feature/MarketplaceTest.php`), a real multi-process MySQL concurrency race test (`backend/tests/mysql_concurrency.php`), and TypeScript type checking for the Next.js frontend.

- **Feature Test Suite (`MarketplaceTest.php`)**: 27 feature tests validating catalog visibility, CSRF/origin rejection, password hashing, email verification signatures, cart ownership, multi-store checkout splitting, price-change `409` guards, voucher quotas, HMAC webhook verification, reservation expiry, order state transitions, immutable ledger entries, verified-only reviews, and controlled refunds.
- **MySQL Concurrency Race Test (`mysql_concurrency.php`)**: Uses `pcntl_fork` against a disposable `shopsphere_test` MySQL 8.4 database (`compose.test.yaml`) to simulate two simultaneous checkout processes competing for the last unit (`stock = 1`), asserting one `SUCCESS`, one `OUT_OF_STOCK`, final `stock = 0`, and `orders = 1`.
- **Frontend Type Checking**: Validates strict TypeScript compilation across `frontend/src`.

```bash
# Run Laravel PHPUnit feature tests inside the backend container
docker compose exec -T backend php artisan test

# Run the simultaneous MySQL concurrency race test
docker compose -f compose.test.yaml run --rm concurrency

# Run frontend TypeScript typecheck
cd frontend && npm run typecheck
```

## Build & Deployment

Both backend and frontend services include dedicated production-oriented Dockerfiles orchestrated via `compose.yaml`.

1. **Backend Container (`backend/Dockerfile`)**
   Built on `composer:2` with `pdo_mysql` and `pcntl` PHP extensions, optimized Composer autoloading, and PHP upload limits configured for product and verification media (`upload_max_filesize=6M`).

2. **Frontend Standalone Container (`frontend/Dockerfile`)**
   Uses a multi-stage `node:24-alpine` build running `npm ci` and `npm run build` with Next.js `output: "standalone"`, executing as the non-root `node` user on port `3000` (mapped to `127.0.0.1:3100`). Security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`) are configured in `frontend/next.config.ts`.

3. **Build and launch the full production-style local stack**
   ```bash
   docker compose up -d --build
   ```

## Contributing

Contributions are welcome to improve documentation, test coverage, or marketplace features. Follow this standard Git workflow when proposing changes:

1. Fork the repository.
2. Create a feature or fix branch from `main` (`git checkout -b feat/your-feature`).
3. Implement your changes and run the relevant backend/frontend checks.
4. Commit and push your branch to your fork.
5. Open a pull request with a clear explanation of the changes and verification steps.

## License

This project is licensed under the MIT License.
See the [LICENSE](LICENSE) file for details.

## Author & Contact

**Yohanes Dimas Pratama**

- GitHub: [github.com/weztcy](https://github.com/weztcy)
- Portfolio: [yohanesdimas.com](https://yohanesdimas.com)
- LinkedIn: [linkedin.com/in/yohanes-dimas](https://www.linkedin.com/in/yohanes-dimas)
