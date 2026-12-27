# Open Commerce Core — v0.1.0

An independent, editable merchant administration starter for an eventual multi-merchant ecommerce platform. A neutral white merchant studio in Traditional Chinese, with local Node.js + SQLite persistence and no external services or dependencies. This is an early application core, not a finished hosted marketplace, public storefront, payment processor, or production SaaS service.

## What works now

| Module | Implemented |
| --- | --- |
| Merchant isolation | Separate store identifier, owner account, hashed-password authentication, expiring hashed sessions. All merchant API reads and writes resolve the store from the authenticated account; relational keys also bind order customers and products to their store. |
| Dashboard | Live order and catalog counts, paid-order total excluding cancelled/refunded orders, seven-day trend and prioritized payment/dispatch/restock tasks based on the merchant's own data. |
| Products | Add/edit SKU, name, category, integer price in the currency's minor unit, available stock, description, preorder and listing toggles; per-store unique SKU. |
| Orders | Select a customer then one or more listed products and quantities. Price/name/SKU are snapshotted; inventory reservations and creation are atomic. Order, payment (manual marking) and shipment statuses are separate. |
| Inventory | Orders reserve available units; non-preorder stock shortages fail atomically. Preorders record any shortfall. Cancellation before shipping restores only reserved units once; no reopening cancelled orders. |
| Customers | Add and edit names/emails, store-scoped unique email, view order history and derived paid totals. Customer email is a data record only, not a storefront login. |
| Settings | Owner can rename store (slug and currency remain immutable); audit log of changes; searchable local merchant workspace. |
| Interactive demo | Standalone HTML built from the same presentation code, operating on clearly fictional browser-local records (no live services). |

## Start the real local application

Requirements: **Node.js 24+**; npm is included. The app only uses built-in Node modules. No npm dependencies/install or third-party account required.

```sh
npm test
npm run setup -- example "Example Shop" HKD owner@example.invalid
npm start
```

The setup command prompts for a **new** password with at least 12 characters. Enter the chosen password privately; do not reuse other credentials. On a TTY the prompt hides input. In an automated local setup, pass the password by stdin (avoid putting it in shell history or command-line arguments).

Open http://127.0.0.1:8787/ in your browser. Sign in with the store slug, owner email and password. The initial store is empty. You can create multiple independent merchants by running setup with different slugs, using the same SQLite file. Merchant records are separated by store ID.

Supported currencies: HKD, USD, SGD, TWD, GBP, EUR, JPY. Amounts are saved as integer minor units; JPY is zero decimals. Currency is immutable for that store.

### Environment configuration

- `COMMERCE_DB`: path to SQLite data file (default `commerce.sqlite`); choose a private writable data directory.
- `HOST`: listening host (default `127.0.0.1`, intentionally not publicly exposed).
- `PORT`: default `8787`.
- `COOKIE_SECURE=1`: enable Secure session cookies behind an **HTTPS** reverse proxy; set it for any deployed HTTPS instance.

Use SQLite's backup command or close the app before a consistent copy of the database. Do not version-control database, WAL/journal files, password data, or backups.

## Preview with fictional records

```sh
npm run preview
```

Open `preview.html` directly in a desktop or mobile browser. It contains the HTML, CSS and JS inline, uses fictional products/customers and browser-local storage, and makes no server calls. Its operations are a browser simulation only, not equivalent to server authentication or tenant isolation. Do not enter real or secret customer information. The banner's “重設示範” control resets simulated data. If local storage is unavailable, data remains in memory until refresh.

## Tests

```sh
npm test
```

The integration suite runs a real local HTTP server against an in-memory SQLite database, checks authenticated versus unauthenticated access, separate store data and ID tampering, cross-site write denial, invalid/duplicate inputs, order snapshots, preorder shortages and exact inventory rollback, independent payment/shipping state, settings/audit isolation, logout, and UI files with CSP headers. All fixtures are synthetic.

## Source map

- `public/index.html` — real entry point
- `public/style.css` — responsive neutral design system, dashboard, tables, forms
- `public/app.js` — client renderer, forms, search, real HTTP API client, demo adapter
- `schema.sql` — database schema, indexes and per-store relational constraints
- `db.mjs` — SQLite open, scrypt credentials, owner provisioning
- `server.mjs` — authenticated store-scoped HTTP API, local session cookies, transactional inventory
- `setup.mjs` — new-store setup via CLI
- `make-preview.mjs` — locally generates the standalone browser demo
- `tests/api.test.mjs` — executable integration tests

## Deployment and security status

This is an **early open-source development starter**. The default configuration listens locally. It does not connect to any existing D1 database, Cloudflare deployment, payment gateway, email account, or external app. It is not yet designed for public traffic. Before a real hosted deployment:

1. Add managed HTTPS, encrypted backups, real account recovery, stronger distributed rate limits, secret management, role management and full operational logging, security review and monitoring. Existing scrypt and cookie protection are baseline safeguards, not a security certification.
2. Replace local SQLite/store provisioning with the chosen managed tenancy/database infrastructure; migrate and validate the composite tenant keys. Cloudflare Workers/Pages are not currently a drop-in Node/SQLite target.
3. Implement payment-provider integration with server-side webhook signature verification, transaction idempotency and reconciliation. Current payment status fields are manual labels, not real money movement. Likewise shipment fields are operational records, not real logistics requests.
4. Add stock reservation expiry, customer storefront and secure customer authentication, product variants/images, taxes, discounts, shipping, returns/refunds, email, merchant permissions, platform subscriptions, store onboarding, usage metering, data retention/export and regulatory policies. Existing prepaid/fulfillment statuses do not automate these processes.
5. Add optimistic product versioning, live concurrency/load tests (stock creation is transactional, but stale product edits can overwrite a saved stock value), migration/rollback procedures, stronger password hashing policy for production and browser compatibility/accessibility QA.
6. Establish a production deployment review, a clear contribution process and a maintenance plan before offering hosted services. The MIT-licensed core is provided as-is, not as a production-ready ecommerce solution.

All demo records and code are isolated from the owner's existing commercial website. No live customer, brand, order or product records are included. No external credentials or provider accounts are required for this local version.

## Contributing and licence

Open Commerce Core v0.1.0 is released under the [MIT License](LICENSE). It is a newly initiated project: adoption and production readiness have not yet been established. Contributions and reproducible feedback are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Run the integration suite before submitting changes. Please use fictional data in issues, screenshots and tests, and never submit customer records, credentials, or production configuration.
