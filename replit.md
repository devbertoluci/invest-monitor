# InvestMonitor - Terminal Financeiro Refinado

## Overview
InvestMonitor is a full-stack investment portfolio monitoring application designed to provide real-time analysis, intelligent recommendations, and robust risk management. Its core purpose is to empower users with sophisticated financial tools, presented through a refined, terminal-inspired interface reminiscent of Bloomberg or Koyfin. The project aims to deliver a comprehensive platform for managing diverse investment portfolios, offering deep insights into performance, risk exposure, and adaptive recommendations across various asset classes.

## User Preferences
I prefer clear, concise communication. When making changes, prioritize core functionalities and ensure backward compatibility. For new features, I prefer a modular approach, allowing for easy integration and future expansion. I value detailed explanations for complex architectural decisions and a consistent coding style throughout the project.

## System Architecture

### UI/UX Decisions
The frontend adopts a "Terminal Financeiro Refinado" aesthetic, emphasizing a dark theme by default with a complementary light theme option. Color schemes utilize a primary accent lime green, with emerald for positive, coral for negative, and amber for warning indicators. Typography is carefully selected: Satoshi for general UI, JetBrains Mono for financial data, and Fraunces for headings, ensuring visual clarity and a sophisticated feel. Custom terminal-style components provide a unique interactive experience, including `MetricCard`, `RecommendationBadge`, `Sparkline`, `SkeletonLoader`, `PriceDisplay`, `CommandPalette`, and `ConfidenceMeter`. Navigation includes a dynamic sidebar and a global command palette (Cmd+K).

### Technical Implementations
The application is built with a modern tech stack: React 18, TypeScript, Tailwind CSS, and shadcn/ui for the frontend; Express.js and TypeScript for the backend; and PostgreSQL with Drizzle ORM for data persistence. Authentication is handled via JWT. State management leverages TanStack Query v5. The system includes a sophisticated adaptive recommendation engine that evaluates assets based on technical, fundamental, sentiment, macro, and (for crypto) on-chain pillars, incorporating various circuit breakers and risk-adjusted weights. A comprehensive backtesting module allows for simulating investment strategies with realistic transaction costs and tax rules.

### Feature Specifications
Key features include:
- **Portfolio Management:** CRUD operations for portfolios and asset tracking across multiple classes (ACAO_BR, ACAO_US, FII, CRIPTO, RENDA_FIXA, ETF).
- **Adaptive Recommendation Engine:** Provides MANTER/RETIRAR/REBALANCEAR recommendations tailored to asset classes and user risk profiles.
- **Risk Management:** Offers detailed risk reports including VaR, Monte Carlo simulations, stress tests, drawdown analysis, and a comprehensive set of risk metrics (Sharpe, Sortino, etc.).
- **Portfolio Intelligence:** Analyzes diversification, correlation, concentration, and factor exposure, adjusting recommendations based on portfolio context.
- **Real-time Event System:** Utilizes WebSockets for real-time price updates, recommendation changes, alert triggers, and system notifications.
- **Market Data Service (Melhoria #6):** Resilient multi-provider data fetching with fallback chains, 3-tier in-memory cache, circuit breakers, data quality gates, and health monitoring. Frontend freshness indicators show data source quality in real-time.
- **Custom Rules Engine (Melhoria #7):** IF→THEN rule engine with visual builder, 8 pre-built templates, rule simulation, and recommendation engine integration. Users create rules without code to override recommendations, block sells, adjust analysis weights, tag assets, and trigger alerts.
- **Brazilian Taxation Module (Melhoria #8):** Complete tax calculation for ações, FIIs, ETFs, crypto, renda fixa, and US stocks. Includes exemption rules (R$20k/month swing trade, R$35k/month crypto/US), loss carryforward, DARF calculation, recommendation enrichment with tax impact, tax optimizer suggestions, sale simulator, and a dedicated fiscal dashboard page. Mandatory legal disclaimer on all tax UI.
- **Alert System:** Allows users to set price targets, stop losses, and take profit alerts.
- **Command Palette:** Global search and navigation functionality.
- **Dark/Light Mode:** User-selectable theme.

### Market Data Service Architecture
Located in `server/market-data/`, the service provides:
- **Providers:** Brapi (B3 stocks), CoinGecko (crypto), BCB (Brazilian macro indicators), Yahoo Finance (global fallback)
- **Fallback Chain:** B3 → Brapi→Yahoo; Crypto → CoinGecko→Yahoo; Macro → BCB; Global → Yahoo
- **Cache (3-tier in-memory):** L1 (30s TTL), L2 (5min TTL), Stale (24h TTL) — all in `CacheManager`
- **Circuit Breaker:** Per-provider, 5 failures → OPEN, 60s recovery → HALF_OPEN, success → CLOSED
- **Quality Gate:** Validates price reasonableness, required fields, freshness
- **Health Monitor:** Periodic pings, latency tracking, success rates
- **API Routes:** `GET /market/health`, `GET /market/quote/:ticker`, `POST /market/quotes/batch`, `GET /market/historical/:ticker`, `GET /market/macro/:indicatorId`
- **Frontend:** PriceDisplay freshness dots (realtime/recent/delayed/stale), DataSourceBanner on Dashboard, Provider Health panel in Settings
- **Market Simulator Integration:** Uses real prices every 60s via batch fetch, falls back to simulated random walks only when all providers fail

### Custom Rules Engine Architecture
Located in `server/rules-engine/`, the engine provides:
- **Types:** 30+ condition fields, 11 operators, 9 action types, 5 priority levels, 5 scope types
- **Condition Evaluator:** Reads from AssetContext (asset, portfolio, recommendation, fundamental, technical, market_data) and evaluates conditions with AND/OR logic groups
- **Action Executor:** Executes actions: override_recommendation, block_sell, block_buy, adjust_score, adjust_pillar_weight, send_alert, send_urgent_alert, add_note, tag_asset
- **Rule Templates:** 8 pre-built templates: stop_loss_custom, take_profit_custom, fii_dy_protection, fii_vacancia_alert, dividend_stock_ignore_technical, max_asset_weight, rsi_oversold_alert, long_hold_negative
- **Engine Orchestrator:** Loads rules from DB, filters by scope (all_assets/specific_asset/asset_type/sector/portfolio), sorts by priority, evaluates conditions, executes actions, merges side effects
- **Integration:** Applies user rules after recommendation engine produces results, merging rule-driven overrides
- **API Routes:** `GET/POST /rules`, `PUT/DELETE /rules/:id`, `PATCH /rules/:id/toggle`, `GET /rules/templates`, `POST /rules/from-template`, `POST /rules/test`
- **Frontend:** Rules page with collapsible template gallery, template customization modal (sliders + natural language preview), advanced rule builder dialog, active rules list with toggle/edit/delete
- **Limits:** Max 50 rules per user, priority levels 1-5 (Critico/Alto/Medio/Baixo/Info)
- **DB Table:** `user_rules` with jsonb columns for conditionGroup, actions, scopeFilter

### Brazilian Taxation Module Architecture
Located in `server/taxation/`, the module provides:
- **Constants:** Tax rates per asset class, exemption limits, DARF codes (6015 for ações/ETF/FII, 4600 for crypto), regressive fixed-income table
- **Rules:** 6 asset class calculators: AcoesBR (15%/20% swing/day trade, R$20k exemption, IRRF 0.005%), FII (20%, no exemption), ETF (15%), Cripto (15%, R$35k exemption), AcoesUS (15%, R$35k exemption), RendaFixa (regressive 22.5%→15%)
- **Tax Calculator:** calculateTax(), simulateSaleTax(), mapAssetTypeToTaxClass()
- **DARF Calculator:** Monthly DARF computation, minimum R$10 rule, due date calculation
- **Tax Optimizer:** Suggestions for tax-loss harvesting, sale splitting for exemption, fixed-income timing
- **Recommendation Enricher:** Enriches RETIRAR/REBALANCEAR recommendations with tax impact (estimated IR, net profit, effective rate)
- **DB Tables:** `taxRecords` (sale transactions + tax calculation), `prejuizosAcumulados` (loss carryforward per type per user)
- **API Routes:** simulate-sale, monthly-summary, prejuizo-acumulado, darf, optimization-suggestions, year-summary, record-sale, mark-paid
- **Frontend:** Fiscal dashboard at `/tax` with exemption bars, DARF card, prejuízo card, optimization suggestions, sale simulator, year history table
- **Legal:** Mandatory disclaimer on all tax UI: "Calculos tributarios sao estimativas para fins informativos..."

### System Design Choices
The architecture separates client and server concerns, with a shared schema for Drizzle and Zod validation. The recommendation engine, backtesting module, portfolio intelligence module, risk management module, market data service, and custom rules engine are designed as distinct, modular components within the backend, facilitating maintainability and scalability. The real-time event system uses an in-memory EventEmitter-based pub/sub bus with WebSocket integration for efficient client-server communication. The market data service provides real prices from external APIs with graceful degradation through fallback chains and multi-layer caching.

## External Dependencies
- **Frontend Framework:** React 18
- **TypeScript:** For both frontend and backend
- **Styling:** Tailwind CSS, shadcn/ui
- **Backend Framework:** Express.js
- **Database:** PostgreSQL
- **ORM:** Drizzle ORM
- **Authentication:** bcryptjs, jsonwebtoken (JWT)
- **State Management:** TanStack Query v5
- **UI Libraries:** cmdk (Command Palette), Sonner (Toasts)
- **WebSockets:** `ws` library (for server)
- **Market Data:** Brapi API (B3), CoinGecko API (crypto), BCB API (macro), Yahoo Finance v8 (global fallback) — no API keys required for basic functionality
