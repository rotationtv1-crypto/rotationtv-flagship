# RotationTV Flagship Monorepo

> Production-grade live streaming platform with real-time gifting, PK battles, and creator monetization.

## Architecture

```
rotationtv-flagship/
├── apps/
│   ├── web/          → Next.js 14 App Router (frontend + API routes)
│   └── worker/       → Inngest background jobs (withdrawals, analytics, automation)
├── packages/
│   ├── types/        → Shared TypeScript types
│   ├── database/     → Supabase client + migrations (33 tables, full RLS)
│   ├── auth/         → Authentication service
│   ├── payments/     → Stripe Connect (Separate Charges & Transfers)
│   ├── livekit/      → Live streaming rooms (Solo/PK/Panel/Audio)
│   ├── gifts/        → Gift system with combos & splits
│   ├── filters/      → Face filters (MediaPipe)
│   ├── ledger/       → Append-only double-entry ledger engine
│   ├── automation/   → Policy-bounded automation with kill switch
│   └── ui/           → Shared component library
└── .github/workflows/  → CI/CD (Cloudflare Pages deployment)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React 18, TailwindCSS, Zustand |
| Backend | Next.js API Routes, Inngest (background jobs) |
| Database | Supabase (PostgreSQL + RLS + Realtime) |
| Payments | Stripe Connect (Separate Charges & Transfers) |
| Live Video | LiveKit (WebRTC) |
| Face Filters | MediaPipe FaceMesh |
| Deployment | Cloudflare Pages + Workers |
| Monorepo | pnpm workspaces + Turborepo |

## Key Features

### 💰 Payments (Stripe Connect)
- **Separate Charges and Transfers** pattern
- Viewers buy coins → Platform charges
- Creators earn diamonds → Platform transfers to connected accounts
- Real-time fee preview engine (60/10/30 split)

### 🎬 Live Studio
- Solo streaming, PK Battles, Panel mode, Audio rooms
- LiveKit WebRTC integration
- Face filters via MediaPipe
- Real-time gift animations

### 📊 Ledger Engine
- Append-only (no UPDATE/DELETE via DB triggers)
- Idempotent entries (unique idempotency_key)
- Full audit trail
- Creator/Agency/Platform split calculation

### ⚡ Automation Engine
- Policy-bounded execution
- Global & per-rule kill switch
- Dry-run mode
- Rate limiting (100/hour)
- Approved action whitelist only

### 🛡️ Admin Console
- Platform treasury overview
- User management & moderation
- System health monitoring
- Audit log viewer
- Global kill switch

## Getting Started

```bash
# Install dependencies
pnpm install

# Start development
pnpm dev

# Build all packages
pnpm build

# Run database migrations
pnpm db:migrate
```

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials.

## Database

The migration creates 33 tables with:
- Full Row Level Security policies
- Append-only ledger enforcement (triggers)
- Auto wallet creation on profile
- Follower count management
- Comprehensive indexes

## Supabase Project

- Project ID: `xynkgaxfwvpcixissxdz`
- Region: Connected to existing project

## Deployment

- Production: Cloudflare Pages (auto-deploy on `main` push)
- Preview: Cloudflare Pages (per-PR)
- Database: Supabase (auto-migrate on `main` push)
