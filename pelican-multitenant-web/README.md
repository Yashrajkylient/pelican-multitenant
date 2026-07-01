# Pelican Web — Code Sample

> **Note:** This repository is a curated code sample for client review purposes. The full application includes additional proprietary modules (API integration layer, authentication internals, backend configuration) not included here.

## Overview

Pelican Web is a full-featured business management and CRM platform built with Next.js 15. It provides tools for managing customers, leads, projects, invoices, quotes, tasks, site visits, and team operations — all under a role-based permission system with multi-tenant support.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router + Turbopack) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3.4 |
| State Management | Zustand 5 |
| Forms | React Hook Form 7 + Zod validation |
| Authentication | NextAuth 4 |
| UI Components | Radix UI / shadcn |
| Push Notifications | Firebase Cloud Messaging |
| Code Quality | ESLint 9, Prettier 3.8, Husky pre-commit hooks |

## What's Included in This Sample

- `src/components/` — 238 React components across 15+ feature modules
- `src/types/` — TypeScript interfaces for all entities
- `src/schemas/` — Zod validation schemas for all forms
- `src/hooks/` — Custom hooks (permissions, notifications, mobile detection)
- `src/contexts/` — Theme and unsaved-changes context providers
- `src/app/` — Full routing structure with Next.js App Router
- `src/middleware.ts` — Auth and routing middleware
- Config files — ESLint, Prettier, Tailwind, TypeScript, Husky

## Key Features

- Customer & Lead CRM with full CRUD, archiving, and notes
- Project management with milestones and timeline views
- Invoice & Quote generation with PDF preview and shareable customer links
- Role-based access control with granular module-level permissions
- Real-time push notifications via Firebase
- Site visit tracking with QR code access
- Activity diary and audit trail logging
- Internal task management and team communication
- Multi-tab session synchronization
- CSRF protection and rate limiting
- Customer portal (invoice/quote view via shared links)
- Responsive layout with mobile navigation

## Project Structure

```
src/
├── app/                  # Next.js App Router — pages and routing
│   ├── admin/            # Admin dashboard (15+ modules)
│   ├── customer/         # Customer-facing portal
│   ├── login/            # Auth pages
│   └── ...
├── components/
│   ├── ui/               # 60+ base UI components (shadcn/Radix)
│   ├── layouts/          # Sidebar, TopNav, MobileNav, GlobalSearch
│   ├── customers/        # Customer feature components
│   ├── leads/            # Lead feature components
│   ├── projects/         # Project feature components
│   ├── invoices/         # Invoice feature components
│   ├── quotes/           # Quote feature components
│   ├── tasks/            # Task feature components
│   ├── dashboard/        # Dashboard widgets and cards
│   └── ...               # 15 more feature modules
├── types/                # TypeScript interfaces for all entities
├── schemas/              # Zod validation schemas
├── hooks/                # Custom React hooks
├── contexts/             # React context providers
└── middleware.ts         # Auth & routing middleware
```

## Code Quality Practices

- Strict TypeScript throughout — no `any` types
- Zod schema validation on all forms
- ESLint 9 with custom ruleset
- Prettier for consistent formatting
- Husky pre-commit hooks enforce lint + format on every commit
- Modular component architecture — each feature is self-contained
- Zustand for predictable, testable state management
