# InvestMonitor - Terminal Financeiro Refinado

## Overview
Full-stack investment portfolio monitoring application with real-time analysis, recommendations, and risk management. Frontend redesigned with "Terminal Financeiro Refinado" aesthetic inspired by Bloomberg/Koyfin.

## Tech Stack
- **Frontend:** React 18 + TypeScript + Tailwind CSS + shadcn/ui
- **Backend:** Express.js + TypeScript
- **Database:** PostgreSQL with Drizzle ORM
- **Auth:** JWT (bcryptjs + jsonwebtoken)
- **State:** TanStack Query v5
- **Fonts:** Satoshi (UI), JetBrains Mono (numbers), Fraunces (headings)
- **Extras:** Command Palette (cmdk), Sonner (toasts)

## Architecture
- `client/src/` - React frontend with wouter routing
- `client/src/components/terminal/` - Custom terminal-style components (9 components)
- `client/src/lib/formatters.ts` - Currency, percent, date formatting utilities
- `server/` - Express API backend
- `shared/schema.ts` - Drizzle schema + Zod validation + shared types

## Design System
- **Dark theme default** - Background #0A0A0F, surfaces #12121A, cards #1A1A24
- **Light theme** - Off-white warm #F8F7F4, cards white, borders #E8E6E1
- **Primary accent:** Lime green (--primary in CSS variables)
- **Positive:** Emerald #34D399 | **Negative:** Coral #F87171 | **Warning:** Amber #FBBF24
- **Typography:** Satoshi for UI, JetBrains Mono for financial data, Fraunces for section titles
- **Sidebar:** Active indicator = 3px vertical bar in accent color
- **Topbar:** Breadcrumb + Command Palette (Cmd+K)

## Custom Components (client/src/components/terminal/)
1. MetricCard - Label + monospace value + optional change indicator
2. RecommendationBadge - MANTER/RETIRAR/REBALANCEAR with semantic colors
3. Sparkline - SVG mini-chart (no axes)
4. SkeletonLoader - Shimmer loading states (text, card, chart, table-row)
5. ScoreBar - Horizontal progress bar with label
6. PriceDisplay - Currency display with flash animation on change
7. EmptyState - Contextual empty state with geometric SVG
8. CommandPalette - Global search (Cmd+K) with navigation
9. ConfidenceMeter - Semicircular gauge (0-100%)

## Pages
- `/` - Auth (login/register) with split layout
- `/dashboard` - Hero patrimony, sparkline, performance bars, urgent recommendations, alert timeline
- `/portfolios` - Portfolio cards with sparklines, create/delete
- `/portfolios/:id` - Asset list (expandable rows), filter tabs, risk report, analysis
- `/recommendations` - All recommendations by portfolio with score bars
- `/alerts` - List/Timeline toggle view, create alerts
- `/settings` - Profile, risk profile selector, theme toggle, notification toggles

## Key Features
- JWT authentication (register/login)
- Portfolio CRUD management
- Asset tracking (ACAO_BR, ACAO_US, FII, CRIPTO, RENDA_FIXA, ETF)
- Recommendation engine (MANTER/RETIRAR/REBALANCEAR) with 3-pillar analysis
- Risk reporting (Sharpe ratio, volatility, concentration)
- Alert system (price targets, stop loss, take profit)
- Command palette navigation (Cmd+K)
- Dark/Light mode toggle

## API Routes
- `/api/v1/auth/*` - Authentication
- `/api/v1/portfolios/*` - Portfolio management
- `/api/v1/assets/*` - Asset management
- `/api/v1/alerts/*` - Alert management
- `/api/v1/dashboard` - Dashboard data

## Demo Credentials
- Email: demo@investmonitor.com
- Password: demo123

## Recommendation Engine
Score = (technical * weight) + (fundamental * weight) + (sentiment * weight)
- score >= 65 → MANTER
- score <= 35 → RETIRAR
- else → REBALANCEAR
Weights adjusted by user risk profile (CONSERVADOR/MODERADO/AGRESSIVO)
