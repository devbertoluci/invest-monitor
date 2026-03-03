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
- **Alert System:** Allows users to set price targets, stop losses, and take profit alerts.
- **Command Palette:** Global search and navigation functionality.
- **Dark/Light Mode:** User-selectable theme.

### System Design Choices
The architecture separates client and server concerns, with a shared schema for Drizzle and Zod validation. The recommendation engine, backtesting module, portfolio intelligence module, and risk management module are designed as distinct, modular components within the backend, facilitating maintainability and scalability. The real-time event system uses an in-memory EventEmitter-based pub/sub bus with WebSocket integration for efficient client-server communication. Simulated market data drives real-time updates for demonstration and testing purposes.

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