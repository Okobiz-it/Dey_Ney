# BongoHaat — Bangladeshi Multivendor Marketplace

A production-oriented multivendor product discovery and inquiry marketplace built for the Bangladeshi market. Visitors browse, search, filter, receive personalized recommendations anonymously (without registration), submit inquiries, and chat live with vendors. Vendors and administrators operate through a dedicated role-separated portal backed by a centralized Express + MongoDB + Socket.IO API.

---

## Architecture Overview

```text
├── client/   # Public Marketplace (Next.js App Router, port 3000)
├── admin/    # Vendor & Admin Portal (Next.js App Router, port 3001)
└── server/   # Authoritative Express.js + TypeScript + MongoDB + Socket.IO API (port 5000)
```

### Core Business & Security Rules
1. **No Customer Accounts**: Visitors browse, search, view products/vendors, submit inquiries, and chat live without registering.
2. **Authoritative Backend**: Neither `client` nor `admin` connects to MongoDB. All validation, RBAC, recommendation scoring, and Socket.IO authorization run on `server`.
3. **Strict Moderation Gate**: Vendor-created products default to `draft` or `pending_review` and only appear publicly after Admin approval. Edits to an already-approved vendor product are stored in `pendingRevision` so the live listing stays unchanged until re-approved. Admin-owned products (`ownershipType: 'admin'`) can be published directly.
4. **Signed Anonymous Visitor Identity**: First-party HTTP-only signed cookie (`bh_vid`) with privacy opt-out, preference reset, PII redaction in search logs, and no device fingerprinting.
5. **Explainable Hybrid Recommendation Engine**: Combines category affinity (0.30), product similarity (0.25), search intent relevance (0.20), popularity (0.10), freshness (0.10), and data-backed vendor quality (0.05) with 7-day time decay, dwell/click/inquiry weights, vendor-diversity caps (max 2 per vendor in top 10), and honest cold-start fallback.
6. **Provider-Based Courier Integration**: Clean `CourierProvider` abstraction (`unconfigured` / `steadfast_sandbox` / `pathao_sandbox`) with idempotency keys, webhook verification, and honest unconfigured state when live credentials are absent.

---

## Role-Permission Matrix

| Capability | Anonymous Customer | Vendor (`pending`/`suspended`) | Vendor (`active`) | Admin / Super Admin |
|---|---|---|---|---|
| Browse / Search / View Products & Vendors | Yes | Yes (public) | Yes (public) | Yes |
| Submit Inquiries & Live Chat (as guest) | Yes | No (portal) | Own conversations | Authorized oversight |
| Register & Manage Own Profile | No | Profile view only | Yes | Manage all vendors |
| Create / Edit / Submit Own Products | No | No | Yes (needs approval) | Manage all + own products |
| Approve / Reject / Suspend Products & Vendors | No | No | No | Yes (logged in AuditLog) |
| Manage Categories / Promotions / Couriers / Settings | No | No | No | Yes |
| View Recommendation & Marketplace Analytics | No | Own product stats | Own stats | Full aggregate analytics |

---

## API Endpoints (`/api/v1`)

- `GET /health` — Server and DB health check
- `GET /docs` — Swagger/OpenAPI interactive documentation
- `/auth` — Vendor registration, login, admin login, refresh/logout, verify-email, forgot/reset-password, me
- `/vendors` — Public vendor profiles (`/slug/:slug`), vendor self-profile, admin vendor listing & status transitions
- `/categories` — Public category tree, admin CRUD & archival
- `/products` — Public catalog, search, filtering, sorting, product detail (`/slug/:slug`), vendor CRUD + submit, admin CRUD + publish
- `/moderation` — Moderation queue, approve/reject/suspend product & revision approvals, moderation history
- `/inventory` — Stock adjustments & inventory log history
- `/events` — `POST /batch` anonymous behavioral event ingestion + privacy opt-out/reset
- `/recommendations` — `/home`, `/similar/:productId`, `/trending`, `/recently-viewed`, `/search`
- `/inquiries` — Public inquiry submission, vendor/admin inquiry inbox & replies
- `/conversations` & `/messages` — Guest/vendor/admin chat rooms, history, message persistence
- `/couriers` — Provider status, shipment creation (idempotent), status sync, webhook handler
- `/uploads` — Multer image upload with magic-byte/MIME validation, Sharp optimization variants, storage adapter
- `/analytics` & `/audit-logs` & `/notifications` & `/promotions` — Dashboard KPIs, recommendation CTR/conversion metrics, audit trail, notifications, homepage banners

---

## Local Setup & Running

### Prerequisites
- Node.js >= 20
- MongoDB (local instance or Docker container)

### 1. Start MongoDB (if using Docker)
```bash
docker run -d --name bongohaat-mongo -p 27017:27017 mongo:7
```

### 2. Configure Environment Variables
Copy `.env.example` values into `server/.env`, `client/.env.local`, and `admin/.env.local`.

### 3. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
npm --prefix admin install
```

### 4. Seed Development Data
```bash
npm run seed
```
Demo accounts seeded for local development:
- **Admin**: `admin@bongohaat.local` / `Admin@123456`
- **Active Vendor 1**: `jamdani@bongohaat.local` / `Vendor@123456`
- **Active Vendor 2**: `techcraft@bongohaat.local` / `Vendor@123456`
- **Pending Vendor**: `pending@bongohaat.local` / `Vendor@123456`

### 5. Run All Applications
```bash
# Terminal 1 - Express API + Socket.IO (http://localhost:5000)
npm run dev:server

# Terminal 2 - Public Marketplace (http://localhost:3000)
npm run dev:client

# Terminal 3 - Vendor & Admin Portal (http://localhost:3001)
npm run dev:admin
```

### 6. Build & Test
```bash
npm run typecheck
npm run test
npm run build
```

---

## Production Deployment Notes
1. **Express API (`server/`)**:
   - Build: `npm --prefix server run build`
   - Run: `npm --prefix server run start` behind a reverse proxy (Nginx / Caddy) with HTTPS so `Secure` HTTP-only cookies work across `client` and `admin`.
   - Configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `VISITOR_COOKIE_SECRET`, `CLIENT_URL`, `ADMIN_URL`, `STORAGE_PROVIDER=s3` (or persistent volume for `UPLOAD_DIR`), and `COURIER_PROVIDER` credentials.
2. **Public Marketplace (`client/`)**:
   - Build: `npm --prefix client run build`
   - Run: `npm --prefix client run start` (port 3000) with `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADMIN_URL`.
3. **Vendor & Admin Portal (`admin/`)**:
   - Build: `npm --prefix admin run build`
   - Run: `npm --prefix admin run start` (port 3001) with `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_SITE_URL`.

---

## Implementation Progress Checklist
- [x] Phase 1: Architecture, DB Schema, API Contract, Role Matrix
- [x] Phase 2: Monorepo & Express/Next.js Foundations
- [x] Phase 3: Authentication, RBAC & Core Schemas
- [x] Phase 4: Categories, Products, Moderation, Search & Uploads
- [x] Phase 5: Anonymous Visitor Tracking & Recommendation Engine
- [x] Phase 6: Inquiries & Real-Time Socket.IO Live Chat
- [x] Phase 7: Public Marketplace Client UI/UX
- [x] Phase 8: Vendor & Admin Dashboard Portals
- [x] Phase 9: Courier Integration Abstraction & Analytics
- [x] Phase 10: Tests, Security Audit, SEO & Production Build Verification
