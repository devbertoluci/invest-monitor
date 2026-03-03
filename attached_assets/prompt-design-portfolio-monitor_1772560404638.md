# Prompt de Design — Frontend do Sistema de Monitoramento de Carteira

> Cole este prompt no agente do Replit para gerar o frontend completo.

---

## Contexto do Projeto

Crie o frontend completo em **React + TypeScript + Tailwind CSS** para um sistema de monitoramento de carteira de investimentos. O backend já está pronto (FastAPI) e fornece todos os endpoints REST descritos no prompt anterior.

O frontend consome a API e apresenta dados de carteira, ativos, recomendações (MANTER / RETIRAR / REBALANCEAR), alertas e relatórios de risco.

---

## Direção Estética: "Terminal Financeiro Refinado"

O conceito visual é inspirado em terminais financeiros profissionais (Bloomberg, Koyfin) cruzado com a elegância editorial de apps como Linear, Raycast e Monzo. NÃO é um dashboard genérico de admin. É uma ferramenta de investidor que transmite **confiança, precisão e clareza**.

### Princípios Visuais Inegociáveis

1. **Tema escuro como padrão** — fundo principal `#0A0A0F` (quase preto com leve tom azulado). Superfícies em `#12121A`. Cards em `#1A1A24`. Bordas sutis em `rgba(255,255,255,0.06)`. Tema claro como alternativa (fundo `#F8F7F4` — off-white quente, cards `#FFFFFF`, bordas `#E8E6E1`).

2. **Tipografia com personalidade** — Font principal: **"Söhne"** (ou fallback para **"Satoshi"** via Google Fonts). Números e dados financeiros: **"JetBrains Mono"** (monospaced) para dar cara de terminal. Headings de destaque: **"Fraunces"** (serif com personalidade) apenas em títulos de seção principais. NÃO usar Inter, Roboto, Arial.

3. **Paleta de cores intencional e restrita:**
   - Accent primário: `#C8FF73` (verde lima vibrante) — usado com moderação para CTAs e destaques positivos
   - Lucro/positivo: `#34D399` (verde esmeralda)
   - Perda/negativo: `#F87171` (vermelho coral suave, NÃO vermelho puro)
   - Alerta/atenção: `#FBBF24` (âmbar dourado)
   - Neutro de texto: `#E4E4E7` (texto primário), `#71717A` (texto secundário)
   - NÃO usar gradientes roxos, azuis elétricos ou qualquer paleta "genérica de dashboard SaaS"

4. **Espaçamento generoso** — Padding mínimo de 24px em cards, 48px entre seções. O app deve "respirar". Density de informação alta, mas organizada com hierarquia visual clara.

5. **Micro-interações sofisticadas (não exageradas):**
   - Hover em cards: leve `translateY(-2px)` + sombra sutil expandida (200ms ease-out)
   - Transição de páginas: fade-in com slide sutil de 8px de baixo para cima (300ms)
   - Números de preço atualizando: flash sutil de cor verde/vermelho por 600ms ao mudar
   - Skeleton loaders com shimmer gradient (NÃO spinners genéricos)
   - Gráficos: animação de desenho da linha da esquerda para direita no load (800ms ease-in-out)

6. **ZERO decoração desnecessária** — Sem ícones decorativos aleatórios, sem ilustrações fofas, sem emojis nos headings. Cada pixel existe por um motivo funcional.

---

## Estrutura de Páginas e Componentes

### Layout Global

```
┌──────────────────────────────────────────────────────┐
│  Sidebar (fixa, 72px colapsada / 260px expandida)    │
│  ┌──────┐  ┌──────────────────────────────────────┐  │
│  │ Logo │  │           Área de Conteúdo            │  │
│  │      │  │                                       │  │
│  │ Nav  │  │  ┌─ Topbar (breadcrumb + busca)────┐  │  │
│  │      │  │  │                                  │  │  │
│  │      │  │  └──────────────────────────────────┘  │  │
│  │      │  │                                       │  │
│  │      │  │  ┌─ Conteúdo Principal ─────────────┐  │  │
│  │      │  │  │                                  │  │  │
│  │      │  │  │                                  │  │  │
│  │      │  │  └──────────────────────────────────┘  │  │
│  └──────┘  └──────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

- **Sidebar:** Ícones minimalistas (Lucide Icons). Itens: Dashboard, Carteiras, Recomendações, Alertas, Configurações. Indicador ativo = barra vertical fina de 3px na cor accent à esquerda do item (não background colorido). Tooltip ao hover quando colapsada.
- **Topbar:** Altura 56px. Breadcrumb à esquerda (`Dashboard / Carteira Principal / PETR4`). Busca global à direita (cmd+K shortcut). Avatar do usuário no canto.
- **Responsivo:** Sidebar vira bottom tab bar no mobile (5 ícones, sem labels, com haptic feedback visual).

---

### Página 1: Dashboard (Home)

Layout assimétrico de 3 colunas (não grid uniforme).

**Seção Hero (topo, largura total):**
- Saudação contextual: "Boa noite, Rafael." (baseado no horário, sem emojis)
- Patrimônio total em destaque grande: `R$ 127.430,00` em Fraunces, 48px
- Variação do dia ao lado: `+R$ 1.230,00 (+0,97%)` em verde com JetBrains Mono, 16px
- Sparkline minimalista do patrimônio dos últimos 30 dias (linha fina branca sem eixos, só a curva — estilo Apple Stocks)

**Coluna Esquerda (60%):**
- **Card "Distribuição da Carteira":** Donut chart elegante (não 3D, não pizza completa — arco de 270° com gap). Cores sólidas sem gradiente. Labels externos conectados por linhas finas. Hover mostra tooltip com valor e %.
- **Card "Performance por Ativo":** Mini bar chart horizontal. Cada barra mostra ticker à esquerda, barra de retorno %, valor à direita. Barras verdes para positivo, coral para negativo. Ordenado por retorno decrescente.

**Coluna Direita (40%):**
- **Card "Recomendações Urgentes":** Lista compacta dos ativos com recomendação RETIRAR. Cada item: ticker + nome curto + badge "RETIRAR" em coral + motivo principal em 1 linha truncada. Máximo 5 itens, link "ver todas".
- **Card "Alertas Recentes":** Timeline vertical minimalista. Ponto colorido + timestamp relativo ("há 2h") + mensagem curta. Último alerta no topo.
- **Card "Sentimento do Mercado":** Gauge semicircular (arco de 180°) mostrando Fear & Greed Index. Abaixo: label "Medo Extremo" / "Neutro" / "Ganância Extrema" com cor correspondente. Um dado, sem poluição.

---

### Página 2: Carteira Detalhada

**Header da Carteira:**
- Nome da carteira em Fraunces 32px
- Métricas em row: Valor Total | Investido | Retorno R$ | Retorno % — cada um em card inline com label em cinza 12px acima e valor em JetBrains Mono 20px abaixo

**Gráfico de Performance (largura total):**
- Line chart do valor da carteira ao longo do tempo
- Fundo preenchido com gradiente transparente (accent color para transparente)
- Toggle de período: 7D | 1M | 3M | 6M | 1A | MAX — pills horizontais, ativa = fundo accent com texto escuro
- Crosshair ao hover mostrando data e valor exatos
- Biblioteca: Recharts ou lightweight-charts (TradingView)

**Tabela de Ativos:**
- CRÍTICO: NÃO usar tabela HTML padrão. Criar um design de lista/cards-table híbrido:
  - Cada ativo é uma row com altura 64px, hover com fundo ligeiramente mais claro
  - Colunas: Ticker (bold) + Nome (cinza) | Tipo (badge minimalista) | Qtd | Preço Médio | Preço Atual | Retorno % (colorido) | Recomendação (badge)
  - Badges de recomendação:
    - MANTER: fundo `rgba(52,211,153,0.1)` + texto verde + borda verde fina
    - RETIRAR: fundo `rgba(248,113,113,0.1)` + texto coral + borda coral fina
    - REBALANCEAR: fundo `rgba(251,191,36,0.1)` + texto âmbar + borda âmbar fina
  - Click na row expande inline (não abre nova página) mostrando mini-gráfico + top 3 razões da recomendação
- Filtros acima da tabela: Todos | Ações BR | Ações US | FIIs | Cripto | ETFs — tabs underline style
- Ordenação por qualquer coluna (click no header)

---

### Página 3: Detalhe do Ativo

Layout split: 65% gráfico | 35% painel de análise.

**Painel do Gráfico (esquerda):**
- Candlestick chart OU line chart (toggle para o usuário)
- Overlay de indicadores técnicos on/off: RSI, MACD, Bollinger Bands, Médias Móveis
- Cada indicador como chip toggleável abaixo do gráfico
- Volume como barras transparentes na base do gráfico

**Painel de Análise (direita):**
- **Bloco "Recomendação":**
  - Badge grande: "MANTER" em verde ou "RETIRAR" em coral (40px, bold)
  - Confiança: barra de progresso fina + número (`78%`)
  - Score breakdown: 3 barras horizontais (Técnica, Fundamentalista, Sentimento) com valores

- **Bloco "Motivos":**
  - Lista de razões com ícone de bullet custom (não genérico — usar um quadrado pequeno de 4px na cor correspondente)
  - Máximo 5 razões exibidas, "ver mais" se houver mais

- **Bloco "Riscos":**
  - Mesmo estilo da lista de motivos, mas com bullet coral

- **Bloco "Stop Loss / Take Profit":**
  - Duas linhas: preço sugerido + distância percentual
  - Visual: mini price ruler vertical mostrando preço atual, stop e take profit como markers

- **Bloco "Dados Fundamentalistas":**
  - Grid 2x3 de métricas: P/L, P/VP, ROE, DY, Dívida/PL, Cresc. Receita
  - Cada métrica: label cinza 11px + valor JetBrains Mono 18px + comparação com setor em texto menor

---

### Página 4: Alertas

- Toggle view: Lista | Timeline
- **Vista Lista:** Cards empilhados. Cada alerta: ícone de tipo + ticker + condição ("PETR4 atingir R$ 42,00") + status (ativo/disparado) + data de criação
- **Vista Timeline:** Linha vertical no centro, alertas alternando esquerda/direita com timestamp
- FAB (floating action button) no canto inferior direito para criar novo alerta — abre modal
- Modal de criação: steps em 2 etapas (1. Escolher ativo, 2. Definir condição) — sem form longo

---

### Página 5: Configurações

- Layout simples de seções empilhadas (não tabs)
- **Perfil:** Nome, email, foto (upload ou iniciais)
- **Perfil de Risco:** 3 cards lado a lado (Conservador / Moderado / Agressivo) com descrição curta. Card selecionado tem borda accent. Click para mudar.
- **Notificações:** Toggles para cada canal (Email, Webhook, Telegram) + campos de configuração que aparecem com slide-down ao ativar
- **Aparência:** Toggle dark/light mode. Preview em tempo real.

---

## Componentes Reutilizáveis a Criar

1. **`<MetricCard>`** — Label + valor + variação opcional. Props: label, value, change, changeType (positive/negative/neutral)
2. **`<Badge>`** — Variantes: manter, retirar, rebalancear, info, warning. Sempre com fundo transparente + borda + texto colorido.
3. **`<Sparkline>`** — Mini gráfico inline, apenas curva sem eixos. Props: data[], color, width, height.
4. **`<SkeletonLoader>`** — Placeholder com shimmer. Variantes: text, card, chart, table-row.
5. **`<ScoreBar>`** — Barra horizontal de progresso com label e valor. Props: label, value (0-100), color.
6. **`<PriceDisplay>`** — Número formatado em BRL/USD com animação de flash ao mudar. Props: value, currency, previousValue.
7. **`<EmptyState>`** — Tela para quando não há dados. Ilustração minimalista em SVG (linhas finas geométricas, NÃO ilustrações cartoon). Texto + CTA.
8. **`<CommandPalette>`** — Busca global (cmd+K). Lista de ações: ir para ativo, criar alerta, mudar carteira. Estilo Linear/Raycast.
9. **`<ToastNotification>`** — Notificação toast no canto superior direito. Entra com slide da direita, sai com fade. Variantes: success, error, warning, info.
10. **`<ConfidenceMeter>`** — Arco semicircular mostrando confiança 0-100%. Cor dinâmica (coral a âmbar a verde).

---

## Detalhes de UX Importantes

### Onboarding (Primeiro Acesso)
- NÃO usar tutorial/walkthrough/tooltip de 5 passos
- Mostrar um empty state elegante no Dashboard com uma única ação: "Criar sua primeira carteira"
- Após criar carteira, mostrar outro empty state: "Adicionar seu primeiro ativo"
- Fluxo de adição de ativo: campo de busca que autocompleta tickers (com debounce de 300ms)
- Após adicionar 1 ativo, o sistema já roda a análise e mostra a primeira recomendação — gratificação imediata

### Feedback Visual de Estado
- **Loading:** Skeleton loaders que imitam o layout real do conteúdo (não spinners)
- **Erro:** Toast de erro + retry button inline (não redirecionar para página de erro)
- **Sucesso:** Toast verde breve (3s) + atualização otimista do dado na UI antes da confirmação do backend
- **Vazio:** Empty states contextuais e bem desenhados para cada seção

### Acessibilidade
- Contraste mínimo WCAG AA em todos os textos
- Focus rings visíveis (outline offset 2px, cor accent) para navegação por teclado
- Aria labels em todos os elementos interativos
- Suporte a prefers-reduced-motion (desativar animações)
- Font size base 16px, escalável

### Performance
- Lazy loading de rotas com React.lazy + Suspense
- Virtualização da tabela de ativos se > 50 itens (react-window)
- Debounce em todas as buscas e filtros
- Memoização de componentes pesados (React.memo)
- Prefetch de dados da próxima página provável (hover no nav item por 200ms)

---

## Bibliotecas Frontend Permitidas

- **React 18+** com TypeScript
- **Tailwind CSS 3+** (custom theme no tailwind.config)
- **Framer Motion** para animações (NÃO usar CSS animations manuais para coisas complexas)
- **Recharts** OU **Lightweight Charts (TradingView)** para gráficos financeiros
- **React Query (TanStack Query)** para data fetching e cache
- **React Router v6** para rotas
- **React Hook Form + Zod** para formulários e validação
- **Lucide React** para ícones (set consistente, NÃO misturar com Font Awesome ou outros)
- **date-fns** para formatação de datas (NÃO moment.js)
- **cmdk** para command palette
- **sonner** para toasts

---

## Padrões de Código

- Componentes em PascalCase, arquivos em kebab-case
- Custom hooks para toda lógica de data fetching (`usePortfolio`, `useRecommendation`, `useAsset`)
- Tipos TypeScript para todos os modelos de dados (espelhando os schemas do backend)
- Constantes de cor e spacing centralizadas (CSS variables + Tailwind config)
- NÃO usar `any` em TypeScript, tipar tudo
- Componentes pequenos e focados (máximo ~150 linhas)
- Pasta structure:

```
src/
├── app/
│   ├── layout.tsx
│   └── routes/
│       ├── dashboard.tsx
│       ├── portfolio.tsx
│       ├── asset-detail.tsx
│       ├── alerts.tsx
│       └── settings.tsx
├── components/
│   ├── ui/              (componentes primitivos: Badge, Button, Card, etc.)
│   ├── charts/          (Sparkline, DonutChart, CandlestickChart, etc.)
│   ├── layout/          (Sidebar, Topbar, PageWrapper)
│   └── features/        (RecommendationPanel, AssetTable, AlertTimeline, etc.)
├── hooks/
│   ├── use-portfolio.ts
│   ├── use-recommendations.ts
│   ├── use-market-data.ts
│   └── use-theme.ts
├── lib/
│   ├── api.ts           (axios instance configurada)
│   ├── formatters.ts    (formatCurrency, formatPercent, formatDate)
│   └── constants.ts
├── types/
│   ├── portfolio.ts
│   ├── asset.ts
│   └── recommendation.ts
└── styles/
    └── globals.css      (Tailwind directives + custom fonts + CSS variables)
```

---

## O que NÃO fazer (Anti-patterns)

- Gradientes roxo-para-azul em backgrounds
- Cards com border-radius > 16px (parecem bolhas de brinquedo)
- Sombras exageradas (box-shadow com spread > 20px)
- Ícones com fundo circular colorido em cada card
- Texto "Bem-vindo ao seu dashboard!" com emoji de foguete
- Sidebar com fundo colorido diferente do resto
- Animações bouncy ou elásticas (parecem UI de app infantil)
- Loading spinner no centro da tela
- Tabelas com zebra striping (linhas alternadas coloridas)
- Mais de 2 fontes diferentes na mesma página
- Hover effects que mudam a cor do background do card inteiro
- Uso de "lorem ipsum" — use dados fake realistas (PETR4, VALE3, ITUB4, BTC, etc.)
- Escrever "powered by AI" ou "inteligência artificial" em lugar nenhum da interface

---

## Dados Mock para Desenvolvimento

Criar fixtures realistas com estes ativos brasileiros e internacionais:

```typescript
const mockAssets = [
  { ticker: "PETR4.SA", name: "Petrobras PN", type: "ACAO_BR", qty: 200, avgPrice: 32.50, currentPrice: 38.90, recommendation: "MANTER", confidence: 78 },
  { ticker: "VALE3.SA", name: "Vale ON", type: "ACAO_BR", qty: 150, avgPrice: 68.00, currentPrice: 61.20, recommendation: "RETIRAR", confidence: 72 },
  { ticker: "ITUB4.SA", name: "Itaú Unibanco PN", type: "ACAO_BR", qty: 300, avgPrice: 28.90, currentPrice: 33.15, recommendation: "MANTER", confidence: 85 },
  { ticker: "HGLG11.SA", name: "CSHG Logística FII", type: "FII", qty: 50, avgPrice: 162.00, currentPrice: 158.30, recommendation: "REBALANCEAR", confidence: 55 },
  { ticker: "AAPL", name: "Apple Inc.", type: "ACAO_US", qty: 10, avgPrice: 178.00, currentPrice: 192.50, recommendation: "MANTER", confidence: 81 },
  { ticker: "BTC", name: "Bitcoin", type: "CRIPTO", qty: 0.15, avgPrice: 42000, currentPrice: 67500, recommendation: "MANTER", confidence: 68 },
  { ticker: "MXRF11.SA", name: "Maxi Renda FII", type: "FII", qty: 100, avgPrice: 10.20, currentPrice: 9.85, recommendation: "RETIRAR", confidence: 63 },
  { ticker: "NVDA", name: "NVIDIA Corp.", type: "ACAO_US", qty: 5, avgPrice: 480.00, currentPrice: 890.00, recommendation: "REBALANCEAR", confidence: 59 },
];
```

---

## Entrega Esperada

1. App React funcional com todas as 5 páginas navegáveis
2. Todos os 10 componentes reutilizáveis implementados
3. Dark mode como padrão, toggle para light mode funcionando
4. Dados mock renderizados realisticamente
5. Gráficos interativos com hover e tooltips
6. Command palette (cmd+K) funcionando
7. Responsivo (desktop + mobile)
8. Zero erros no console
9. Tipografia, cores e espaçamento exatamente como especificado
