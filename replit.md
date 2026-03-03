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
- `/portfolios/:id` - Asset list (expandable rows), filter tabs, risk report, analysis, intelligence link
- `/portfolios/:id/intelligence` - Portfolio Intelligence (diversification, correlation, concentration, factors, adjusted recommendations)
- `/recommendations` - All recommendations by portfolio with score bars
- `/alerts` - List/Timeline toggle view, create alerts
- `/settings` - Profile, risk profile selector, theme toggle, notification toggles

## Key Features
- JWT authentication (register/login)
- Portfolio CRUD management
- Asset tracking (ACAO_BR, ACAO_US, FII, CRIPTO, RENDA_FIXA, ETF)
- Adaptive recommendation engine (MANTER/RETIRAR/REBALANCEAR) with per-asset-class profiles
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
- `/api/v1/portfolios/:id/backtest` - Start backtest (POST), history (GET /history)
- `/api/v1/backtest/:runId` - Status (GET), full result (/full), equity curve (/equity-curve), trades (/trades), delete (DELETE)

## Demo Credentials
- Email: demo@investmonitor.com
- Password: demo123

## Recommendation Engine (Adaptive)
Located in `server/recommendation-engine/`:
- **types.ts** - Core types (IndicatorWeight, PillarConfig, AssetProfile, etc.)
- **profiles.ts** - 6 asset-class profiles (ACAO_BR, ACAO_US, FII, CRIPTO, ETF, RENDA_FIXA)
- **analyzers.ts** - Pillar-level score computation with indicator-level detail
- **circuit-breakers.ts** - 18 circuit breaker rules (stop loss, take profit, DY drop, etc.)
- **score-aggregator.ts** - Weighted score aggregation with risk-adjusted weights
- **engine.ts** - Main orchestrator

### Pillars
- **Technical** (RSI, MACD, Bollinger, MMs, Volume, ADX)
- **Fundamental** (P/L, P/VP, ROE, DY, Debt — class-specific)
- **Sentiment** (Market trend, sector momentum, fear/greed)
- **Macro** (Selic, IPCA, currency, risk premium)
- **On-Chain** (Crypto only: exchange flow, whale activity, funding rate)

### Decision Logic
Score = Σ (pillar_score × risk_adjusted_weight)
- score >= 65 → MANTER (confidence scales 50-99%)
- score <= 35 → RETIRAR (confidence scales 50-99%)
- else → REBALANCEAR (confidence 30-49.5%)

### Circuit Breakers (override scoring)
- stop_loss_15pct / stop_loss_25pct (crypto) → RETIRAR
- take_profit_50pct / take_profit_100pct (crypto) → REBALANCEAR
- dy_drop_30pct, vacancia_critica, credit_downgrade, etc.

### Risk-Adjusted Weights
Each asset class has 3 weight profiles (CONSERVADOR/MODERADO/AGRESSIVO).
Example ACAO_BR Moderado: technical 30%, fundamental 35%, sentiment 15%, macro 20%
Example FII Conservador: technical 10%, fundamental 55%, sentiment 5%, macro 30%

## Backtesting Module
Located in `server/backtesting/`:
- **types.ts** - BacktestConfig, SimulatedTrade, PortfolioSnapshot, BacktestMetrics, BacktestResult, etc.
- **data-loader.ts** - Seeded random walk price generator per asset class (volatility/trend varies)
- **trade-simulator.ts** - Executes recommendation-driven trades with transaction costs, slippage, Brazilian tax rules
- **metrics-calculator.ts** - Return, risk (Sharpe/Sortino/Calmar), drawdown, recommendation accuracy, benchmark comparison
- **simulation-runner.ts** - Walk-forward simulation engine (no lookahead), integrates recommendation engine
- **index.ts** - Barrel exports

### Trade Rules
- RETIRAR confidence >= 60 → sell 100%
- RETIRAR confidence 40-59 → sell 50%
- REBALANCEAR confidence >= 50 → sell 30%
- MANTER → hold

### Tax Rules (BR simplified)
- Stocks: 15% on profit (exempt if monthly sales <= R$20k)
- FII: 20% on profit (no exemption)
- Crypto: 15% on profit (exempt if monthly sales <= R$35k)
- ETF: 15% on profit

### Accuracy Evaluation
- MANTER correct if price didn't drop >2% in 30 days
- RETIRAR correct if price dropped or stayed flat (<= +2% in 30 days)
- REBALANCEAR correct if price moved >3% in either direction in 30 days

### Database Tables
- `backtest_runs` - Config, summary metrics, full JSONB result
- `backtest_trades` - Individual simulated trades per run (includes costBasis, pnl fields)

### Frontend Page: `/backtest`
Config form → 6 hero metric cards → equity curve chart → drawdown chart → recommendation accuracy → benchmark table → trades table (paginated) → cost breakdown → history list

## Portfolio Intelligence Module (Melhoria #3)
Located in `server/portfolio-intelligence/`:
- **types.ts** - Sector/Geography/RiskFactor enums, AssetMetadata, CorrelationMatrix, ConcentrationBreakdown, CorrelationCluster, FactorExposure, DiversificationScore, RecommendationAdjustment, PortfolioIntelligenceResult
- **asset-registry.ts** - Static registry of 20+ assets (PETR4.SA, VALE3.SA, ITUB4.SA, BTC, ETH, AAPL, NVDA, etc.) with sector, geography, risk factors, factor sensitivity. Fallback inference for unknown tickers
- **correlation-analyzer.ts** - Pearson correlation matrix from daily returns, agglomerative clustering (pure TS), cluster detection (threshold 0.60)
- **concentration-analyzer.ts** - HHI index, concentration analysis across 4 dimensions (individual, sector, geography, asset class), configurable warning thresholds
- **factor-exposure.ts** - Weighted factor exposure scoring per risk factor, risk levels (low/medium/high/critical), hedge suggestions
- **diversification-scorer.ts** - Overall diversification score (0-100) from 5 sub-scores: sector 25%, geography 15%, asset class 20%, correlation 25%, factor 15%. Grades A-F
- **recommendation-adjuster.ts** - Adjusts individual recommendation scores based on portfolio context (concentration penalty, diversification bonus, cluster redundancy, factor exposure)
- **orchestrator.ts** - Coordinates all analyzers into a single PortfolioIntelligenceResult
- **index.ts** - Barrel exports

### API Endpoints
- `GET /api/v1/portfolios/:id/intelligence` - Full portfolio intelligence analysis
- `GET /api/v1/portfolios/:id/correlation-matrix` - Correlation matrix + clusters
- `GET /api/v1/portfolios/:id/concentration` - Concentration breakdowns
- `GET /api/v1/portfolios/:id/factor-exposure` - Factor exposures
- `GET /api/v1/portfolios/:id/diversification-score` - Diversification score with grade

### Frontend Page: `/portfolios/:id/intelligence`
5 tabs: Visao Geral (grade card + 5 progress bars + suggestions), Correlacao (NxN heatmap + clusters), Concentracao (3 pie charts + individual bars + HHI), Fatores (exposure bars + hedge suggestions), Rec. Ajustadas (before/after table with delta + expandable reasons)

### Adjustment Rules
- Concentration penalty: up to -12 (single asset >=35%) or -6 (>=20%)
- Sector concentration penalty: up to -10 (>=60%) or -5 (>=40%)
- Single sector representative bonus: +6
- Cluster redundancy penalty: -10 (worst half of correlated cluster)
- Critical factor exposure penalty: -5

## Real-Time Event System (Melhoria #4)
Located in `server/events/`:
- **event-types.ts** - EventType enum (21 event types), EventPriority, EventScope, AppEvent interface, factory functions for common events (priceUpdated, recommendationChanged, circuitBreaker, alertTriggered, portfolioValueUpdated, portfolioAssetAdded/Removed, systemAnalysis)
- **event-bus.ts** - In-memory EventEmitter-based pub/sub bus with deduplication (60s TTL), rate limiting per event type, channel resolution (user/portfolio/broadcast/type), event storage (last 200 per channel)
- **websocket-gateway.ts** - WebSocket server (ws library) on `/ws` path, JWT auth via query param, connection manager with rooms/channels, heartbeat (30s), event replay on reconnect, bidirectional protocol (subscribe/unsubscribe/ping)
- **market-simulator.ts** - Simulated price updates every 15s with per-asset-class volatility (CRIPTO 1.5%, ACAO_BR 0.5%, FII 0.3%, etc.), updates DB prices and emits price.updated + portfolio.value_updated events
- **index.ts** - Barrel exports

### WebSocket Protocol
- Connect: `ws://host/ws?token=<JWT>`
- Server → Client messages: `connected`, `heartbeat`, `pong`, `replay`, `subscribed`, event objects (AppEvent)
- Client → Server messages: `{ action: "subscribe", channel }`, `{ action: "unsubscribe", channel }`, `{ action: "ping" }`
- Auto-reconnect with exponential backoff (1s → 30s max)

### Event Types
- `price.updated` - Asset price change (rate-limited 5s per ticker)
- `price.significant_change` - Price move >2%
- `recommendation.changed` - Recommendation action changed
- `recommendation.circuit_breaker` - Circuit breaker triggered (CRITICAL priority)
- `alert.triggered` - User alert condition met
- `portfolio.value_updated` - Portfolio total value changed (rate-limited 10s)
- `portfolio.asset_added/removed` - Asset added/removed
- `system.analysis_started/completed` - Analyze endpoint events
- `market.*` - Market-level events (rate-limited)

### Event Producers (in routes.ts)
- Asset creation → `portfolio.asset_added`
- Asset deletion → `portfolio.asset_removed`
- Analysis endpoint → `system.analysis_started/completed`, `recommendation.changed` (on change), `recommendation.circuit_breaker` (on trigger)
- Market simulator → `price.updated`, `portfolio.value_updated`

### Frontend Hooks
- `client/src/hooks/use-websocket.ts` - Singleton WebSocket connection, `useWebSocket()` for status/subscribe/disconnect, `useWebSocketEvent(type, handler)` for event listeners
- `client/src/hooks/use-price-flash.ts` - `usePriceFlash()` returns `getFlashClass(ticker)` for CSS animation classes
- `client/src/components/terminal/connection-indicator.tsx` - Header indicator (green pulse=LIVE, amber=reconnecting, red=OFFLINE)
- `client/src/components/terminal/event-toast-handler.tsx` - Toasts for critical events (circuit breaker: no auto-dismiss, rec change: 8s, alert: 5s)

### CSS Animations
- `price-flash-up` - 600ms green background flash
- `price-flash-down` - 600ms red background flash

### API Endpoints
- `GET /api/v1/ws/stats` - WebSocket connection stats (authenticated)
