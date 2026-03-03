# InvestMonitor - Monitoramento Inteligente de Carteira de Investimentos

## Overview
Full-stack investment portfolio monitoring application with real-time analysis, recommendations, and risk management.

## Tech Stack
- **Frontend:** React 18 + TypeScript + Tailwind CSS + shadcn/ui
- **Backend:** Express.js + TypeScript
- **Database:** PostgreSQL with Drizzle ORM
- **Auth:** JWT (bcryptjs + jsonwebtoken)
- **State:** TanStack Query v5

## Architecture
- `client/src/` - React frontend with wouter routing
- `server/` - Express API backend
- `shared/schema.ts` - Drizzle schema + Zod validation + shared types

## Key Features
- JWT authentication (register/login)
- Portfolio CRUD management
- Asset tracking (ACAO_BR, ACAO_US, FII, CRIPTO, RENDA_FIXA, ETF)
- Recommendation engine (MANTER/RETIRAR/REBALANCEAR) with 3-pillar analysis
- Risk reporting (Sharpe ratio, volatility, concentration)
- Alert system (price targets, stop loss, take profit)
- Dashboard with performance overview

## Data Models
- Users (auth + risk profile)
- Portfolios (user's investment portfolios)
- Assets (individual holdings with recommendations)
- Transactions (buy/sell records)
- Alerts (price and recommendation alerts)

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
