# Portfolio Project Data — ShopSphere - Multi-Vendor E-Commerce Marketplace

- **Category:** `web-development` (`Web Development`)
- **Accent Color:** `cyan`
- **Target Assets Folder:** `public/images/projects/shopsphere_multi_vendor_e/`
- **Required Local Images:** `banner.webp`, `image01.webp` .. `image29.webp`

## TypeScript Data (`ProjectCaseStudy`)

```typescript
{
  "id": "shopsphere-multi-vendor-e-commerce-marketplace",
  "code": "PRO-66 // WEB-14",
  "title": "ShopSphere - Multi-Vendor E-Commerce Marketplace",
  "category": "web-development",
  "categoryLabel": "Website",
  "year": "2026",
  "status": "Completed",
  "accentColor": "cyan",
  "repoUrl": "https://github.com/weztcy/ShopSphere-Multi-Vendor-E-Commerce-Marketplace",
  "license": "MIT License",
  "banner": "/images/projects/shopsphere_multi_vendor_e/banner.webp",
  "summary": "Full-stack multi-vendor e-commerce marketplace with atomic cross-store checkout, HMAC payment webhooks, seller ledger, and admin governance.",
  "projectDescription": "ShopSphere is a full-stack multi-vendor marketplace built with Next.js and Laravel that unifies cross-store shopping carts, pessimistic MySQL stock reservation, parent-to-seller order splitting, HMAC-verified payment webhooks, controlled refunds, and role-based vendor and admin portals.",
  "architectureSummary": "Next.js App Router and same-origin BFF API proxy connected to a Laravel 13 REST API, MySQL 8.4 transactional store, queue workers, and scheduler.",
  "techStack": [
    "Next.js",
    "React",
    "TypeScript",
    "Tailwind CSS",
    "PHP",
    "Laravel",
    "MySQL",
    "Docker",
    "Docker Compose",
    "PHPUnit",
    "Mailpit"
  ],
  "telemetryMatrix": {
    "projectType": "Full-Stack Web Application",
    "targetPlatform": "Modern Web Browsers and Docker",
    "primaryDomain": "Multi-Vendor E-Commerce Marketplace",
    "architecturePipeline": "Next.js BFF Proxy to Laravel API",
    "testingAndAudit": "Passed",
    "projectStatus": "Completed",
    "projectYear": "2026"
  },
  "projectInfo": {
    "projectType": "Full-Stack Multi-Vendor Marketplace",
    "developmentStatus": "Completed",
    "developmentYear": "2026",
    "platform": "Web & Docker Compose",
    "projectCategory": "Web Development"
  },
  "projectBackground": "Multi-vendor marketplaces often struggle when customers purchase items from several independent stores in one cart, risking overselling, inconsistent shipping quotes, and tangled commission accounting. ShopSphere addresses this by combining a unified storefront with atomic per-vendor order splitting and ledger tracking.",
  "problemStatements": [
    {
      "title": "Concurrent Overselling on Limited Variant Stock",
      "description": "High-demand product variants can be checked out simultaneously by competing shoppers, causing negative inventory or double-sold last units without row-level database locking.",
      "issueCode": "ISSUE_01"
    },
    {
      "title": "Coupled Multi-Store Order Fulfillment",
      "description": "A single customer checkout containing items from multiple vendors cannot share one fulfillment status or shipping fee because each store packs, ships, and earns commission independently.",
      "issueCode": "ISSUE_02"
    },
    {
      "title": "Unverified Payment Callbacks & Duplicate Webhook Processing",
      "description": "Payment gateway webhooks are susceptible to replay attacks, signature spoofing, or late delivery after a checkout reservation has already expired.",
      "issueCode": "ISSUE_03"
    },
    {
      "title": "Mutable Commission & Financial Drift",
      "description": "Updating platform commission rates or issuing partial-store refunds across discounted multi-vendor orders can corrupt historical earnings unless rates and ledger entries are immutable.",
      "issueCode": "ISSUE_04"
    }
  ],
  "projectObjectives": [
    {
      "title": "Zero-Oversell Atomic Checkout Engine",
      "description": "Enforce pessimistic MySQL row locks, idempotency keys, and 30-minute stock reservations with automated background expiration so the last unit can never be sold twice.",
      "targetTag": "TARGET_01"
    },
    {
      "title": "Parent-to-Seller Order Splitting",
      "description": "Partition each cross-store checkout into one parent payment order and isolated per-store seller orders with independent shipping quotes, fulfillment state machines, and tracking numbers.",
      "targetTag": "TARGET_02"
    },
    {
      "title": "Cryptographically Verified & Idempotent Settlement",
      "description": "Authenticate payment webhooks with HMAC-SHA256 signatures, deduplicate event IDs, reject mismatched amounts, and allocate voucher discounts accurately during pre-shipment refunds.",
      "targetTag": "TARGET_03"
    },
    {
      "title": "Audited Role-Based Operations",
      "description": "Deliver dedicated Customer, Seller Center, and Admin Center portals with SHA-256 session cookies, same-origin CSRF checks, immutable seller ledger entries, and administrative audit logs.",
      "targetTag": "TARGET_04"
    }
  ],
  "coreFeatures": [
    {
      "title": "Cross-Store Catalog, Filtering & Storefronts",
      "description": "Buyers discover products across verified stores with keyword search, category counts, price bounds, rating filters, sorting, variant selection, and dedicated vendor storefront pages.",
      "badge": "Storefront"
    },
    {
      "title": "Unified Cart & Multi-Store Checkout Engine",
      "description": "Groups cart items by store, calculates per-store regular or express shipping fees, validates voucher quotas, checks expected totals, and reserves stock inside a single database transaction.",
      "badge": "Checkout"
    },
    {
      "title": "HMAC Payment Webhooks & Controlled Refunds",
      "description": "Processes sandbox payment callbacks with HMAC-SHA256 verification and idempotent event logs, while supporting full pre-shipment seller-order refunds that restore stock and recalculate parent status.",
      "badge": "Payments"
    },
    {
      "title": "Seller Center & Immutable Financial Ledger",
      "description": "Empowers verified sellers to manage products, SKUs, stock adjustments, sequential order fulfillment, CSV sales reports, and immutable SALE and COMMISSION ledger balances.",
      "badge": "Seller Portal"
    },
    {
      "title": "Admin Center & Compliance Audit Trail",
      "description": "Provides marketplace-wide GMV analytics, private store verification document downloads, user/product/review moderation, voucher and commission governance, support tickets, and audit logs.",
      "badge": "Admin Governance"
    }
  ],
  "interfaceShowcase": [
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image01.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image02.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image03.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image04.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image05.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image06.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image07.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image08.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image09.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image10.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image11.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image12.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image13.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image14.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image15.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image16.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image17.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image18.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image19.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image20.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image21.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image22.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image23.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image24.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image25.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image26.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image27.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image28.webp"
    },
    {
      "imageUrl": "/images/projects/shopsphere_multi_vendor_e/image29.webp"
    }
  ],
  "userFlow": {
    "summary": "Shoppers browse active vendor catalogs, add variants across stores into one cart, obtain live per-store shipping quotes, execute idempotent checkout with 30-minute stock locks, settle payment via signed webhooks, and track each store shipment through verified completion.",
    "steps": [
      {
        "step": "01",
        "title": "Catalog Discovery & Variant Selection",
        "description": "Shoppers filter active products across verified stores by category, price, or rating and add selected variant SKUs to their unified cross-store cart without prematurely locking inventory.",
        "actorOrNode": "Buyer / ShopSphere Storefront"
      },
      {
        "step": "02",
        "title": "Multi-Store Quote & Voucher Validation",
        "description": "The checkout quote endpoint groups cart items by vendor, computes per-store shipping fees via DemoShipping, validates voucher eligibility and quotas, and returns the exact expected total.",
        "actorOrNode": "CustomerController / CheckoutService"
      },
      {
        "step": "03",
        "title": "Idempotent Checkout & Stock Reservation",
        "description": "Submitting checkout with an Idempotency-Key acquires pessimistic MySQL locks on variants and vouchers, verifies expected_total, splits the transaction into parent_orders and seller_orders, and reserves stock for 30 minutes.",
        "actorOrNode": "CheckoutService / MySQL 8.4"
      },
      {
        "step": "04",
        "title": "Signed Webhook Payment Settlement",
        "description": "Payment verification validates the HMAC-SHA256 signature, records a unique payment_events entry, transitions parent and seller orders to PAID, consumes the voucher redemption, and notifies sellers.",
        "actorOrNode": "PaymentController / PaymentService"
      },
      {
        "step": "05",
        "title": "Per-Store Fulfillment, Ledger & Verified Review",
        "description": "Each seller advances their seller_order through PROCESSING, READY_TO_SHIP, and SHIPPED with a tracking number; buyer completion credits immutable SALE and COMMISSION ledger entries and unlocks verified reviews.",
        "actorOrNode": "SellerController / CustomerController"
      }
    ]
  },
  "systemArchitecture": {
    "summary": "ShopSphere separates concerns between a Next.js App Router frontend with a same-origin BFF API proxy and a stateless Laravel 13 REST API backed by MySQL 8.4, database-driven email queues, scheduled reservation expiration workers, and isolated private/public file storage.",
    "layers": [
      {
        "name": "Presentation & Same-Origin BFF Layer",
        "role": "Renders the storefront, Seller Center, and Admin Center while proxying browser API calls same-origin with security headers and cookie forwarding.",
        "components": [
          "Next.js App Router",
          "ShopSphere UI & Portals",
          "BFF API Catch-All Proxy"
        ]
      },
      {
        "name": "Security & Middleware Layer",
        "role": "Enforces SHA-256 session token validation, HttpOnly SameSite=Strict cookies, Origin header CSRF checks, role-based access control, and named rate limiters.",
        "components": [
          "ApiSession Middleware",
          "ApiOrigin Middleware",
          "Laravel Rate Throttle Groups"
        ]
      },
      {
        "name": "Transactional Domain Services",
        "role": "Orchestrates atomic multi-vendor checkout, pessimistic inventory locking, HMAC payment verification, shipping fee calculation, and controlled pre-shipment refunds.",
        "components": [
          "CheckoutService",
          "PaymentService",
          "RefundService",
          "DemoShipping & SandboxPayment"
        ]
      },
      {
        "name": "Persistence, Async Workers & Storage",
        "role": "Maintains ACID transactional integrity in MySQL, delivers queued verification/reset emails via Mailpit, expires unpaid reservations every minute, and isolates private KYC documents.",
        "components": [
          "MySQL 8.4 InnoDB",
          "Laravel Queue Worker & Scheduler",
          "Private Local & Public Media Disks"
        ]
      }
    ]
  },
  "databaseDataFlow": {
    "type": "Database Schema / ERD",
    "summary": "Relational MySQL 8.4 schema linking multi-store catalog entities to split parent-and-seller order fulfillment, idempotent payment/refund tracking, voucher redemptions, immutable financial ledgers, and compliance audit logs.",
    "entitiesOrPipelines": [
      {
        "name": "users & api_tokens",
        "type": "Table",
        "fields": ["id", "email", "role", "active", "email_verified_at", "hash", "expires_at"]
      },
      {
        "name": "stores",
        "type": "Table",
        "fields": ["id", "user_id", "name", "slug", "city", "document_path", "status", "commission_rate"]
      },
      {
        "name": "products & product_variants",
        "type": "Table",
        "fields": ["id", "store_id", "category_id", "price", "status", "hidden", "sku", "stock", "options"]
      },
      {
        "name": "parent_orders & seller_orders",
        "type": "Table",
        "fields": ["id", "user_id", "number", "idempotency_key", "status", "total", "expires_at", "store_id", "commission", "net_income", "tracking_number", "history"]
      },
      {
        "name": "payments, payment_events & refunds",
        "type": "Table",
        "fields": ["id", "parent_order_id", "reference", "status", "amount", "refunded_amount", "event_id", "payload_hash", "seller_order_id", "reason"]
      },
      {
        "name": "ledger_entries & audit_logs",
        "type": "Table",
        "fields": ["id", "store_id", "seller_order_id", "type", "amount", "user_id", "action", "resource", "details"]
      }
    ]
  },
  "technicalImplementation": [
    {
      "category": "Concurrency & Stock Integrity",
      "title": "Pessimistic Locking & Ordered Multi-Store Reservations",
      "description": "CheckoutService locks the user row and orders cart items by product_variant_id before executing SELECT ... FOR UPDATE on variants and vouchers, preventing deadlocks and ensuring the last unit cannot be oversold under parallel MySQL transactions.",
      "badge": "ACID Locking"
    },
    {
      "category": "Idempotency & Price Safety",
      "title": "Idempotency-Key & Expected Total Verification",
      "description": "Every checkout requires an 8–80 character Idempotency-Key paired with a unique (user_id, idempotency_key) index and compares computed totals against expected_total, returning HTTP 409 without reserving stock if catalog or shipping prices drifted.",
      "badge": "Idempotent"
    },
    {
      "category": "Webhook & Payment Security",
      "title": "HMAC-SHA256 Verification & Expiry Guard",
      "description": "SandboxPayment validates X-Payment-Signature using constant-time hash_equals against a 32+ char secret, deduplicates event_id payloads via SHA-256 hash comparison, and blocks late PAID events from reviving expired reservations.",
      "badge": "HMAC-SHA256"
    },
    {
      "category": "Financial Accounting",
      "title": "Immutable Ledger & Proportional Discount Refunds",
      "description": "Order completion writes unique (seller_order_id, type) SALE and COMMISSION ledger rows using checkout-time rate snapshots, while RefundService allocates marketplace voucher discounts per seller order so cumulative refunds never exceed payment amount.",
      "badge": "Ledger Safety"
    },
    {
      "category": "Session & Origin Hardening",
      "title": "SHA-256 Token Hashing & Same-Origin Enforcement",
      "description": "ApiSession hashes 64-char tokens with SHA-256 inside api_tokens, binds browser sessions to HttpOnly SameSite=Strict cookies, enforces strict Origin header matching on non-safe requests, and invalidates all tokens on password reset or deactivation.",
      "badge": "Session Guard"
    }
  ],
  "primaryTechSpecs": {
    "programmingLanguage": "TypeScript & PHP",
    "framework": "Next.js & Laravel",
    "database": "MySQL"
  },
  "architectureQuality": {
    "badges": [
      "Pessimistic Stock Locking",
      "Idempotent Checkout Engine",
      "HMAC Webhook Security",
      "Immutable Seller Ledger"
    ]
  }
}
```
