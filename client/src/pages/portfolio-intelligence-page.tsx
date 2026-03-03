import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { authFetch } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton } from "@/components/terminal/skeleton-loader";
import {
  ArrowLeft,
  Brain,
  Shield,
  BarChart3,
  Network,
  Target,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Lightbulb,
  Layers,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

type TabType = "overview" | "correlation" | "concentration" | "factors" | "recommendations";

const tabItems: { value: TabType; label: string; icon: any }[] = [
  { value: "overview", label: "Visao Geral", icon: Brain },
  { value: "correlation", label: "Correlacao", icon: Network },
  { value: "concentration", label: "Concentracao", icon: Layers },
  { value: "factors", label: "Fatores", icon: BarChart3 },
  { value: "recommendations", label: "Rec. Ajustadas", icon: Target },
];

const GRADE_COLORS: Record<string, string> = {
  A: "text-emerald-400",
  B: "text-lime-400",
  C: "text-amber-400",
  D: "text-orange-400",
  F: "text-red-400",
};

const GRADE_BG: Record<string, string> = {
  A: "bg-emerald-400/10 border-emerald-400/30",
  B: "bg-lime-400/10 border-lime-400/30",
  C: "bg-amber-400/10 border-amber-400/30",
  D: "bg-orange-400/10 border-orange-400/30",
  F: "bg-red-400/10 border-red-400/30",
};

const RISK_COLORS: Record<string, string> = {
  low: "bg-emerald-400/80",
  medium: "bg-amber-400/80",
  high: "bg-orange-400/80",
  critical: "bg-red-500/80",
};

const RISK_TEXT: Record<string, string> = {
  low: "text-emerald-400",
  medium: "text-amber-400",
  high: "text-orange-400",
  critical: "text-red-400",
};

const PIE_COLORS = [
  "hsl(83, 100%, 73%)",
  "hsl(160, 84%, 39%)",
  "hsl(47, 95%, 53%)",
  "hsl(16, 100%, 66%)",
  "hsl(210, 79%, 46%)",
  "hsl(280, 65%, 60%)",
  "hsl(340, 82%, 52%)",
  "hsl(120, 60%, 50%)",
  "hsl(30, 100%, 55%)",
  "hsl(190, 90%, 45%)",
];

function ScoreProgressBar({ label, score, max = 100 }: { label: string; score: number; max?: number }) {
  const pct = Math.min(100, (score / max) * 100);
  const color = pct >= 70 ? "bg-emerald-400" : pct >= 50 ? "bg-amber-400" : "bg-red-400";
  return (
    <div className="space-y-1" data-testid={`score-bar-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground uppercase tracking-wider">{label}</span>
        <span className="font-mono text-foreground">{score.toFixed(0)}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function DiversificationOverview({ data }: { data: any }) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const ds = data.diversificationScore;
  if (!ds) return null;

  return (
    <div className="space-y-6" data-testid="section-diversification-overview">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`rounded-lg border p-6 flex flex-col items-center justify-center ${GRADE_BG[ds.grade] || GRADE_BG.F}`} data-testid="card-grade">
          <span className={`font-serif text-7xl font-bold ${GRADE_COLORS[ds.grade] || GRADE_COLORS.F}`} data-testid="text-grade">
            {ds.grade}
          </span>
          <div className="mt-2 font-mono text-2xl text-foreground" data-testid="text-overall-score">{ds.overallScore.toFixed(1)} / 100</div>
          <div className="mt-1 text-xs text-muted-foreground text-center">Score de Diversificacao</div>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <ScoreProgressBar label="Setorial" score={ds.sectorScore} />
            <ScoreProgressBar label="Geografica" score={ds.geographyScore} />
            <ScoreProgressBar label="Classe de Ativo" score={ds.assetClassScore} />
            <ScoreProgressBar label="Correlacao" score={ds.correlationScore} />
            <ScoreProgressBar label="Fatores de Risco" score={ds.factorScore} />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4" data-testid="card-summary">
        <p className="text-sm text-muted-foreground leading-relaxed">{ds.summary}</p>
      </div>

      {ds.improvementSuggestions && ds.improvementSuggestions.length > 0 && (
        <div className="rounded-lg border border-border bg-card overflow-hidden" data-testid="card-suggestions">
          <button
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors"
            onClick={() => setShowSuggestions(!showSuggestions)}
            data-testid="button-toggle-suggestions"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              Sugestoes de Melhoria ({ds.improvementSuggestions.length})
            </div>
            {showSuggestions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showSuggestions && (
            <div className="px-4 pb-4 space-y-2">
              {ds.improvementSuggestions.map((s: string, i: number) => (
                <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <span className="text-primary mt-0.5 shrink-0">{i + 1}.</span>
                  <span>{s}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CorrelationHeatmap({ data }: { data: any }) {
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number; val: number } | null>(null);
  const cm = data.correlationMatrix;
  if (!cm || !cm.tickers || cm.tickers.length === 0) return <div className="text-muted-foreground text-sm">Sem dados de correlacao.</div>;

  const n = cm.tickers.length;

  function getColor(val: number): string {
    if (val >= 0.8) return "bg-red-500/80";
    if (val >= 0.5) return "bg-orange-400/60";
    if (val >= 0.2) return "bg-amber-400/30";
    if (val > -0.2) return "bg-muted/30";
    if (val > -0.5) return "bg-blue-400/30";
    if (val > -0.8) return "bg-blue-500/60";
    return "bg-blue-600/80";
  }

  return (
    <div className="space-y-6" data-testid="section-correlation">
      <div className="rounded-lg border border-border bg-card p-4 overflow-x-auto">
        <h3 className="text-sm font-medium text-foreground mb-4">Matriz de Correlacao ({cm.periodDays} dias)</h3>
        <div className="inline-block min-w-max">
          <div className="flex">
            <div className="w-20 h-8" />
            {cm.tickers.map((t: string, i: number) => (
              <div key={i} className="w-16 h-8 flex items-center justify-center text-[9px] font-mono text-muted-foreground -rotate-45 origin-center">
                {t.replace(".SA", "")}
              </div>
            ))}
          </div>
          {cm.tickers.map((rowTicker: string, row: number) => (
            <div key={row} className="flex">
              <div className="w-20 h-10 flex items-center text-[10px] font-mono text-muted-foreground truncate pr-2">
                {rowTicker.replace(".SA", "")}
              </div>
              {cm.matrix[row]?.map((val: number, col: number) => (
                <div
                  key={col}
                  className={`w-16 h-10 flex items-center justify-center text-[10px] font-mono border border-background/50 cursor-crosshair transition-all ${getColor(val)} ${
                    hoveredCell?.row === row && hoveredCell?.col === col ? "ring-1 ring-primary" : ""
                  }`}
                  onMouseEnter={() => setHoveredCell({ row, col, val })}
                  onMouseLeave={() => setHoveredCell(null)}
                  data-testid={`cell-corr-${row}-${col}`}
                >
                  {row === col ? "1.00" : val.toFixed(2)}
                </div>
              ))}
            </div>
          ))}
        </div>
        {hoveredCell && (
          <div className="mt-3 text-xs text-muted-foreground font-mono" data-testid="tooltip-correlation">
            {cm.tickers[hoveredCell.row]?.replace(".SA", "")} x {cm.tickers[hoveredCell.col]?.replace(".SA", "")} = {hoveredCell.val.toFixed(4)}
          </div>
        )}
        <div className="flex items-center gap-2 mt-4 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-blue-600/80 rounded-sm" /> -1.0</div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-muted/30 rounded-sm" /> 0.0</div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500/80 rounded-sm" /> +1.0</div>
        </div>
      </div>

      {data.clusters && data.clusters.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-4" data-testid="section-clusters">
          <h3 className="text-sm font-medium text-foreground">Clusters de Correlacao</h3>
          {data.clusters.map((cluster: any, i: number) => (
            <div key={i} className="rounded-md border border-border bg-muted/20 p-3 space-y-2" data-testid={`card-cluster-${i}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Network className="w-3.5 h-3.5 text-primary" />
                  <span className="text-xs font-medium font-mono text-foreground">
                    {cluster.tickers.join(", ")}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Corr. media: {cluster.avgIntraCorrelation?.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
                <span>Fator dominante: <span className="text-foreground">{cluster.dominantFactor}</span></span>
                <span>Peso combinado: <span className="text-foreground">{cluster.combinedWeightPct?.toFixed(1)}%</span></span>
              </div>
              {cluster.riskDescription && (
                <p className="text-[11px] text-amber-400/80 flex items-start gap-1.5">
                  <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                  {cluster.riskDescription}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ConcentrationCharts({ data }: { data: any }) {
  const concentration = data.concentration;
  if (!concentration) return null;

  const dimensions = [
    { key: "sector", label: "Setorial" },
    { key: "geography", label: "Geografica" },
    { key: "asset_class", label: "Classe de Ativo" },
  ];

  return (
    <div className="space-y-6" data-testid="section-concentration">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {dimensions.map(({ key, label }) => {
          const breakdown = concentration[key];
          if (!breakdown) return null;
          const chartData = Object.entries(breakdown.allocations).map(([name, value]) => ({
            name, value: value as number,
          }));

          return (
            <div key={key} className="rounded-lg border border-border bg-card p-4" data-testid={`chart-concentration-${key}`}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-medium text-foreground uppercase tracking-wider">{label}</h4>
                <span className="text-[10px] font-mono text-muted-foreground">HHI: {breakdown.hhiIndex}</span>
              </div>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={65}
                      innerRadius={35}
                      strokeWidth={1}
                      stroke="hsl(var(--background))"
                    >
                      {chartData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11, fontFamily: "monospace" }}
                      formatter={(value: any) => [`${Number(value).toFixed(1)}%`, ""]}
                    />
                    <Legend
                      formatter={(value: string) => <span className="text-[10px] text-muted-foreground">{value}</span>}
                      iconSize={8}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 text-[10px] text-muted-foreground space-y-0.5">
                <div>Top 1: <span className="font-mono text-foreground">{breakdown.top1Pct}%</span></div>
                <div>Top 3: <span className="font-mono text-foreground">{breakdown.top3Pct}%</span></div>
              </div>
              {breakdown.warnings && breakdown.warnings.length > 0 && (
                <div className="mt-3 space-y-1">
                  {breakdown.warnings.slice(0, 2).map((w: string, i: number) => (
                    <p key={i} className="text-[10px] text-amber-400/80 flex items-start gap-1">
                      <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                      {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {concentration.individual && (
        <div className="rounded-lg border border-border bg-card p-4" data-testid="card-individual-concentration">
          <h4 className="text-xs font-medium text-foreground uppercase tracking-wider mb-3">Concentracao Individual</h4>
          <div className="space-y-2">
            {Object.entries(concentration.individual.allocations)
              .sort(([, a], [, b]) => (b as number) - (a as number))
              .map(([ticker, weight]) => (
                <div key={ticker} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-foreground w-24 truncate">{ticker}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${(weight as number) >= 35 ? "bg-red-500" : (weight as number) >= 20 ? "bg-amber-400" : "bg-primary"}`}
                      style={{ width: `${Math.min(100, weight as number)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground w-12 text-right">{(weight as number).toFixed(1)}%</span>
                </div>
              ))}
          </div>
          {concentration.individual.warnings && concentration.individual.warnings.length > 0 && (
            <div className="mt-3 space-y-1">
              {concentration.individual.warnings.map((w: string, i: number) => (
                <p key={i} className="text-[10px] text-amber-400/80 flex items-start gap-1">
                  <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FactorExposureView({ data }: { data: any }) {
  const exposures = data.factorExposures;
  if (!exposures || exposures.length === 0) return <div className="text-muted-foreground text-sm">Sem dados de exposicao a fatores.</div>;

  const [expandedFactor, setExpandedFactor] = useState<string | null>(null);

  return (
    <div className="space-y-4" data-testid="section-factors">
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h3 className="text-sm font-medium text-foreground">Exposicao a Fatores de Risco</h3>
        {exposures.map((exp: any, i: number) => (
          <div key={i} className="space-y-1" data-testid={`factor-row-${i}`}>
            <button
              className="w-full flex items-center justify-between hover:bg-muted/30 rounded-md px-2 py-1 transition-colors"
              onClick={() => setExpandedFactor(expandedFactor === exp.factor ? null : exp.factor)}
              data-testid={`button-factor-${i}`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs text-foreground">{exp.factor}</span>
                <span className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded ${RISK_TEXT[exp.riskLevel]} bg-muted/50`}>
                  {exp.riskLevel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-muted-foreground">{exp.exposureScore.toFixed(1)}</span>
                {expandedFactor === exp.factor ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </div>
            </button>
            <div className="px-2">
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${RISK_COLORS[exp.riskLevel]}`}
                  style={{ width: `${Math.min(100, exp.exposureScore)}%` }}
                />
              </div>
            </div>
            {expandedFactor === exp.factor && (
              <div className="px-2 py-2 space-y-2">
                {exp.contributingAssets && exp.contributingAssets.slice(0, 5).map((c: any, j: number) => (
                  <div key={j} className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="font-mono">{c.ticker}</span>
                    <div className="flex items-center gap-3">
                      <span>Peso: {c.weightPct.toFixed(1)}%</span>
                      <span>Sens.: {c.sensitivity.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
                {exp.hedgeSuggestion && (
                  <p className="text-[10px] text-primary/90 mt-2 flex items-start gap-1.5 bg-primary/5 rounded-md p-2">
                    <Shield className="w-3 h-3 mt-0.5 shrink-0" />
                    {exp.hedgeSuggestion}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdjustedRecommendations({ data }: { data: any }) {
  const adjustments = data.adjustedRecommendations;
  if (!adjustments || adjustments.length === 0) return <div className="text-muted-foreground text-sm">Sem recomendacoes ajustadas.</div>;

  const [expandedTicker, setExpandedTicker] = useState<string | null>(null);

  function recBadge(rec: string) {
    if (rec === "MANTER") return "bg-emerald-400/10 text-emerald-400 border-emerald-400/30";
    if (rec === "RETIRAR") return "bg-red-400/10 text-red-400 border-red-400/30";
    return "bg-amber-400/10 text-amber-400 border-amber-400/30";
  }

  function deltaIcon(delta: number) {
    if (delta > 0) return <TrendingUp className="w-3 h-3 text-emerald-400" />;
    if (delta < 0) return <TrendingDown className="w-3 h-3 text-red-400" />;
    return <Minus className="w-3 h-3 text-muted-foreground" />;
  }

  return (
    <div className="space-y-4" data-testid="section-adjusted-recommendations">
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
          <span className="w-24">Ativo</span>
          <span className="w-28 text-center">Rec. Original</span>
          <span className="w-16 text-right">Score</span>
          <span className="w-28 text-center">Rec. Ajustada</span>
          <span className="w-16 text-right">Score Aj.</span>
          <span className="w-16 text-right">Delta</span>
          <span className="flex-1" />
        </div>
        {adjustments.map((adj: any, i: number) => (
          <div key={i} className="border-b border-border last:border-b-0" data-testid={`row-adj-${adj.ticker}`}>
            <button
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors text-left"
              onClick={() => setExpandedTicker(expandedTicker === adj.ticker ? null : adj.ticker)}
              data-testid={`button-adj-${adj.ticker}`}
            >
              <span className="w-24 text-xs font-mono font-medium text-foreground">{adj.ticker}</span>
              <span className={`w-28 text-center text-[10px] font-mono px-2 py-0.5 rounded border ${recBadge(adj.originalRecommendation)}`}>
                {adj.originalRecommendation}
              </span>
              <span className="w-16 text-right text-[10px] font-mono text-muted-foreground">{adj.originalScore.toFixed(1)}</span>
              <span className={`w-28 text-center text-[10px] font-mono px-2 py-0.5 rounded border ${recBadge(adj.adjustedRecommendation)}`}>
                {adj.adjustedRecommendation}
              </span>
              <span className="w-16 text-right text-[10px] font-mono text-foreground">{adj.adjustedScore.toFixed(1)}</span>
              <span className="w-16 text-right flex items-center justify-end gap-1 text-[10px] font-mono">
                {deltaIcon(adj.adjustmentDelta)}
                <span className={adj.adjustmentDelta > 0 ? "text-emerald-400" : adj.adjustmentDelta < 0 ? "text-red-400" : "text-muted-foreground"}>
                  {adj.adjustmentDelta > 0 ? "+" : ""}{adj.adjustmentDelta.toFixed(1)}
                </span>
              </span>
              <span className="flex-1 flex justify-end">
                {expandedTicker === adj.ticker ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>
            {expandedTicker === adj.ticker && (
              <div className="px-4 pb-3 space-y-1.5">
                {adj.adjustmentReasons.map((r: string, j: number) => (
                  <p key={j} className="text-[10px] text-muted-foreground flex items-start gap-1.5">
                    <span className="text-primary shrink-0">•</span>
                    {r}
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PortfolioIntelligencePage() {
  const { id: portfolioId } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<TabType>("overview");

  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ["/api/v1/portfolios", portfolioId, "summary"],
    queryFn: async () => {
      const res = await authFetch(`/api/v1/portfolios/${portfolioId}/summary`);
      if (!res.ok) throw new Error("Failed to load portfolio");
      return res.json();
    },
    enabled: !!portfolioId,
  });

  const { data: intelligence, isLoading: loadingIntelligence, error: intelligenceError } = useQuery({
    queryKey: ["/api/v1/portfolios", portfolioId, "intelligence"],
    queryFn: async () => {
      const res = await authFetch(`/api/v1/portfolios/${portfolioId}/intelligence`);
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text);
      }
      return res.json();
    },
    enabled: !!portfolioId,
    staleTime: 60000,
  });

  if (loadingPortfolio || loadingIntelligence) return <DashboardSkeleton />;

  if (intelligenceError) {
    return (
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => navigate(`/portfolios/${portfolioId}`)} data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-serif font-semibold text-foreground">Portfolio Intelligence</h1>
        </div>
        <div className="rounded-lg border border-red-400/30 bg-red-400/5 p-6 text-center space-y-2" data-testid="card-error">
          <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
          <p className="text-sm text-muted-foreground">Erro ao analisar inteligencia da carteira.</p>
          <p className="text-xs text-muted-foreground font-mono">{(intelligenceError as Error).message}</p>
          <Button size="sm" variant="outline" onClick={() => navigate(`/portfolios/${portfolioId}`)} data-testid="button-back-to-portfolio">
            Voltar para Carteira
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-6" data-testid="page-portfolio-intelligence">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => navigate(`/portfolios/${portfolioId}`)} data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-serif font-semibold text-foreground" data-testid="text-page-title">Portfolio Intelligence</h1>
            <p className="text-xs text-muted-foreground">{portfolio?.name}</p>
          </div>
        </div>
        {intelligence?.diversificationScore && (
          <div className="flex items-center gap-2">
            <div className={`text-3xl font-serif font-bold ${GRADE_COLORS[intelligence.diversificationScore.grade]}`} data-testid="text-header-grade">
              {intelligence.diversificationScore.grade}
            </div>
            <div className="text-[10px] text-muted-foreground">
              <div className="font-mono text-foreground">{intelligence.diversificationScore.overallScore.toFixed(0)}/100</div>
              <div>Diversificacao</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
        {tabItems.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.value}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.value
                  ? "text-foreground border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab(tab.value)}
              data-testid={`tab-${tab.value}`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="min-h-[400px]">
        {activeTab === "overview" && intelligence && <DiversificationOverview data={intelligence} />}
        {activeTab === "correlation" && intelligence && <CorrelationHeatmap data={intelligence} />}
        {activeTab === "concentration" && intelligence && <ConcentrationCharts data={intelligence} />}
        {activeTab === "factors" && intelligence && <FactorExposureView data={intelligence} />}
        {activeTab === "recommendations" && intelligence && <AdjustedRecommendations data={intelligence} />}
      </div>

      {intelligence?.analyzedAt && (
        <div className="text-[10px] text-muted-foreground text-right font-mono" data-testid="text-analyzed-at">
          Analisado em: {new Date(intelligence.analyzedAt).toLocaleString("pt-BR")}
        </div>
      )}
    </div>
  );
}
