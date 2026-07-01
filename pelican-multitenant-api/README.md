# Pelican API — Code Sample

A curated excerpt from **Pelican API**, a multi-tenant SaaS backend that takes a business
through the full lead → customer → project → visit → quote → invoice lifecycle, plus a
separate super-admin control plane for managing tenants.

This repository is a **code quality sample**, not the product. It exists to show how the
team structures an Express/Sequelize REST API — error handling, validation, security
middleware, and utility design — without exposing the business logic, data model, or
credentials that make the real application run.

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | Node.js, Express 4 |
| Database / ORM | PostgreSQL, Sequelize |
| Auth | JWT (access/refresh), Passport, Google/Apple social login |
| Validation | Joi schemas |
| File storage | AWS S3 |
| Notifications | Firebase Cloud Messaging, AWS SNS, SMTP (Nodemailer) |
| Payments | Stripe |
| Documents | Puppeteer (PDF generation), ExcelJS, json2csv |
| API docs | Swagger / OpenAPI |
| Process management | node-cron scheduled jobs |

## What's included in this sample

- **Custom error hierarchy** (`errors/`) — typed application errors (`ValidationError`,
  `NotFoundError`, `ConflictError`, etc.) that carry HTTP status codes and machine-readable
  codes through the stack.
- **Centralized error handling** (`middleware/errorHandler.middleware.js`) — sanitizes
  error output for clients, logs full context server-side, and normalizes Sequelize/JWT/
  custom error shapes into one response format.
- **Request validation schemas** (`routes/validations/`) — a representative slice of the
  Joi schemas used across the API (auth, invoices, quotes, users, lead conversion),
  showing patterns like conditional validation (`Joi.when`), field stripping, and
  whitelisted unknown-key rejection.
- **Security-conscious middleware/config** (`config/`) — environment-aware CORS whitelisting,
  tiered rate limiting (auth/OTP/authenticated/public) with progressive backoff, and
  fail-fast startup validation of required environment variables.
- **Generic utilities** (`utils/`, `helpers/`) — SQL-injection-safe `ORDER BY` builder with
  column whitelisting, pagination helpers, log redaction for sensitive fields, and
  centralized error formatting/sanitization.

## Key features (of the full product — not all present in this sample)

- Multi-tenant architecture with per-tenant role- and permission-based access control
- Lead → customer conversion pipeline with activity/audit trails
- Quote and invoice workflows: line items, VAT, discounts/grants, deposits, e-signatures,
  status tracking, and PDF generation
- Field visit and project/milestone scheduling with reminders
- Super-admin panel for tenant management, impersonation, and platform-wide auditing
- Push/email/SMS notifications and scheduled reminder jobs

## Folder structure

```
pelicanapi-showcase/
├── errors/                  # Custom error classes
├── middleware/               # Centralized error-handling middleware
├── config/                   # CORS, rate limiting, env validation
├── helpers/                   # Generic, business-agnostic helpers
├── utils/                    # Error formatting/sanitization utilities
├── routes/
│   └── validations/          # Sample Joi request-validation schemas
└── package.json
```

## What's not here

This is a **partial sample**. The full application includes proprietary modules that are
intentionally excluded from this public repository:

- Controllers, services, and repository layers (business logic)
- Full route/API surface and Swagger documentation
- Database models, migrations, and seeders
- Authentication internals (token issuance/verification, RBAC/permission resolution)
- Scheduled job logic (invoice/quote/visit reminders, account lifecycle jobs)
- Email and PDF templates
- CI/CD pipelines and infrastructure/deployment configuration
- Environment configuration and secrets

As a result, **this repository is not runnable as-is** — it's meant to be read, not deployed.

## License

Provided for evaluation purposes only. Not licensed for reuse or redistribution.
