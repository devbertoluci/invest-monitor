import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { authFetch, authApiRequest } from "@/lib/auth";
import {
  Receipt,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calculator,
  Lightbulb,
  CheckCircle2,
  Clock,
  Info,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const DISCLAIMER = "Calculos tributarios sao estimativas para fins informativos. Nao substituem orientacao de contador ou consultor tributario. Consulte um profissional para sua declaracao de IR.";

function fmt(v: number): string {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function DisclaimerBanner() {
  return (
    <div className="bg-muted/50 border border-border rounded-lg p-3 flex items-start gap-2" data-testid="disclaimer-banner">
      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
      <p className="text-xs text-muted-foreground leading-relaxed">{DISCLAIMER}</p>
    </div>
  );
}

function DisclaimerFooter() {
  return (
    <div className="mt-8 pt-3 border-t border-border/30 text-center" data-testid="disclaimer-footer">
      <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
        Estimativas tributarias para fins informativos. Nao constituem assessoria fiscal, contabil ou juridica. Consulte um contador ou consultor tributario para sua declaracao de IR.
      </p>
    </div>
  );
}

function ExemptionBar({ label, current, limit, unit }: { label: string; current: number; limit: number; unit: string }) {
  const pct = Math.min((current / limit) * 100, 100);
  const isExempt = current <= limit;

  return (
    <div className="space-y-1.5" data-testid={`exemption-bar-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-mono text-xs ${isExempt ? "text-emerald-500" : "text-red-400"}`}>
          {unit} {fmt(current)} / {unit} {fmt(limit)}
        </span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${isExempt ? "bg-emerald-500/70" : "bg-red-400/70"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex items-center gap-1 text-[10px]">
        {isExempt ? (
          <>
            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
            <span className="text-emerald-500">Dentro da isencao</span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-3 w-3 text-red-400" />
            <span className="text-red-400">Isencao ultrapassada</span>
          </>
        )}
      </div>
    </div>
  );
}

function MonthlySummaryCard() {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/tax/monthly-summary/current"],
    queryFn: async () => { const r = await authFetch("/api/v1/tax/monthly-summary/current"); return r.json(); },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Resumo do Mes</CardTitle></CardHeader>
        <CardContent><div className="animate-pulse h-32 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  if (!data) return null;

  return (
    <Card data-testid="card-monthly-summary">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Receipt className="h-4 w-4 text-primary" />
          Resumo do Mes ({data.month})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ExemptionBar label="Acoes (Swing Trade)" current={data.totalVendasAcoes || 0} limit={20000} unit="R$" />
        <ExemptionBar label="Criptoativos" current={data.totalVendasCripto || 0} limit={35000} unit="R$" />
        <ExemptionBar label="Acoes US" current={data.totalVendasAcoesUs || 0} limit={35000} unit="R$" />

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="text-center p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground">FIIs</p>
            <p className="font-mono text-sm">R$ {fmt(data.totalVendasFii || 0)}</p>
            <p className="text-[10px] text-muted-foreground/70">Sem isencao</p>
          </div>
          <div className="text-center p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground">ETFs</p>
            <p className="font-mono text-sm">R$ {fmt(data.totalVendasEtf || 0)}</p>
            <p className="text-[10px] text-muted-foreground/70">Sem isencao</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <span className="text-sm text-muted-foreground">IR total do mes</span>
          <span className={`font-mono text-lg font-semibold ${(data.totalImpostoMes || 0) > 0 ? "text-red-400" : "text-emerald-500"}`}>
            R$ {fmt(data.totalImpostoMes || 0)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function DARFCard() {
  const { toast } = useToast();
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/tax/darf", month],
    queryFn: async () => { const r = await authFetch(`/api/v1/tax/darf/${month}`); return r.json(); },
  });

  const markPaid = async (recordId: string) => {
    try {
      await authApiRequest("PATCH", `/api/v1/tax/darf/${recordId}/mark-paid`);
      queryClient.invalidateQueries({ queryKey: ["/api/v1/tax/darf", month] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/tax/monthly-summary/current"] });
      toast({ title: "DARF marcada como paga" });
    } catch {
      toast({ title: "Erro ao marcar DARF", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">DARF do Mes</CardTitle></CardHeader>
        <CardContent><div className="animate-pulse h-24 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  const darfs = data?.darfs || [];

  return (
    <Card data-testid="card-darf">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-primary" />
          DARF do Mes
        </CardTitle>
      </CardHeader>
      <CardContent>
        {darfs.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-emerald-500/50" />
            <p className="text-sm">Nenhuma DARF devida este mes</p>
          </div>
        ) : (
          <div className="space-y-3">
            {darfs.map((darf: any, i: number) => (
              <div key={i} className="p-3 border border-border rounded-lg space-y-2" data-testid={`darf-item-${i}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-2xl font-bold text-foreground">
                    R$ {fmt(darf.valorPrincipal)}
                  </span>
                  {darf.acimaMinimo ? (
                    <Badge variant="destructive" className="text-xs" data-testid={`darf-badge-${i}`}>A pagar</Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">Acumula</Badge>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div>
                    <span className="block text-[10px]">Codigo</span>
                    <span className="font-mono">{darf.codigo}</span>
                  </div>
                  <div>
                    <span className="block text-[10px]">Vencimento</span>
                    <span className="font-mono">{darf.vencimento}</span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground">{darf.descricao}</p>
                {darf.acimaMinimo && darf.recordId && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs mt-1"
                    onClick={() => markPaid(darf.recordId)}
                    data-testid={`button-mark-paid-${i}`}
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Marcar como paga
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PrejuizoCard() {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/tax/prejuizo-acumulado"],
    queryFn: async () => { const r = await authFetch("/api/v1/tax/prejuizo-acumulado"); return r.json(); },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Prejuizo Acumulado</CardTitle></CardHeader>
        <CardContent><div className="animate-pulse h-20 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  const prejuizos = data?.prejuizos || [];

  return (
    <Card data-testid="card-prejuizo">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-primary" />
          Prejuizo Acumulado
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent className="max-w-[250px] text-xs">
              Prejuizo pode ser compensado com lucros futuros do mesmo tipo. Nao expira.
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {prejuizos.map((p: any) => (
            <div key={p.tipo} className="text-center p-3 bg-muted/30 rounded-lg" data-testid={`prejuizo-${p.tipo}`}>
              <p className="text-[10px] text-muted-foreground mb-1">{p.label}</p>
              <p className={`font-mono text-sm font-semibold ${p.saldo < 0 ? "text-red-400" : "text-muted-foreground/50"}`}>
                R$ {fmt(p.saldo)}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function OptimizationCard() {
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/tax/optimization-suggestions"],
    queryFn: async () => { const r = await authFetch("/api/v1/tax/optimization-suggestions"); return r.json(); },
  });
  const [expanded, setExpanded] = useState(true);

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Sugestoes de Otimizacao</CardTitle></CardHeader>
        <CardContent><div className="animate-pulse h-20 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  const suggestions = data?.suggestions || [];

  const urgencyBadge = (urgency: string) => {
    const map: Record<string, { label: string; className: string }> = {
      immediate: { label: "Agora", className: "bg-red-500/20 text-red-400 border-red-500/30" },
      this_month: { label: "Este mes", className: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
      this_quarter: { label: "Trimestre", className: "bg-slate-500/20 text-slate-400 border-slate-500/30" },
      year_end: { label: "Final do ano", className: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
    };
    const info = map[urgency] || map.this_month;
    return <Badge variant="outline" className={`text-[10px] ${info.className}`}>{info.label}</Badge>;
  };

  return (
    <Card data-testid="card-optimization">
      <CardHeader className="cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <CardTitle className="text-base flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-primary" />
          Sugestoes de Otimizacao
          <Badge variant="secondary" className="text-[10px] ml-auto mr-2">{suggestions.length}</Badge>
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </CardTitle>
      </CardHeader>
      {expanded && (
        <CardContent>
          {suggestions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nenhuma sugestao no momento.</p>
          ) : (
            <div className="space-y-3">
              {suggestions.map((s: any, i: number) => (
                <div key={i} className="p-3 border border-border rounded-lg" data-testid={`suggestion-${i}`}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="text-sm font-medium">{s.title}</h4>
                    {urgencyBadge(s.urgency)}
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{s.description}</p>
                  {s.estimatedSavingsBrl > 0 && (
                    <p className="text-xs text-emerald-500 font-mono">
                      Economia estimada: R$ {fmt(s.estimatedSavingsBrl)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function SimulatorCard() {
  const { toast } = useToast();
  const [ticker, setTicker] = useState("");
  const [quantity, setQuantity] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [result, setResult] = useState<any>(null);
  const [simulating, setSimulating] = useState(false);

  const { data: portfolios } = useQuery<any[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => { const r = await authFetch("/api/v1/portfolios"); return r.json(); },
  });
  const firstPortfolioId = portfolios?.[0]?.id;
  const { data: assetsData } = useQuery<any[]>({
    queryKey: ["/api/v1/portfolios", firstPortfolioId, "assets"],
    queryFn: async () => { const r = await authFetch(`/api/v1/portfolios/${firstPortfolioId}/assets`); return r.json(); },
    enabled: !!firstPortfolioId,
  });

  const simulate = async () => {
    if (!ticker || !quantity) {
      toast({ title: "Preencha ticker e quantidade", variant: "destructive" });
      return;
    }
    setSimulating(true);
    try {
      const params = new URLSearchParams({ ticker, quantity });
      if (salePrice) params.set("salePrice", salePrice);
      const res = await authFetch(`/api/v1/tax/simulate-sale?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.message || "Erro na simulacao", variant: "destructive" });
        return;
      }
      setResult(data);
    } catch {
      toast({ title: "Erro ao simular", variant: "destructive" });
    } finally {
      setSimulating(false);
    }
  };

  return (
    <Card data-testid="card-simulator">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          Simulador de Venda
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Ativo</Label>
            {assetsData && assetsData.length > 0 ? (
              <Select value={ticker} onValueChange={setTicker}>
                <SelectTrigger data-testid="select-ticker">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {assetsData.map((a: any) => (
                    <SelectItem key={a.id} value={a.ticker}>{a.ticker}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Ex: PETR4.SA"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                data-testid="input-ticker"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Quantidade</Label>
            <Input
              type="number"
              placeholder="Ex: 100"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              data-testid="input-quantity"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Preco de venda (opcional)</Label>
            <Input
              type="number"
              placeholder="Cotacao atual"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              data-testid="input-sale-price"
            />
          </div>
        </div>

        <Button onClick={simulate} className="w-full" disabled={simulating} data-testid="button-simulate">
          <Calculator className="h-4 w-4 mr-2" />
          {simulating ? "Simulando..." : "Simular"}
        </Button>

        {result && (
          <div className="mt-4 p-4 border-l-4 border-primary bg-muted/30 rounded-r-lg space-y-2" data-testid="simulation-result">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Lucro Bruto</span>
              <span className={`font-mono text-sm ${result.transaction?.netProfit >= 0 ? "text-emerald-500" : "text-red-400"}`}>
                R$ {fmt(result.transaction?.netProfit || 0)}
              </span>
            </div>

            {result.isExempt ? (
              <div className="flex items-center gap-2 p-2 bg-emerald-500/10 rounded">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-xs text-emerald-500 font-medium">ISENTO de IR</span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">IR Estimado</span>
                  <span className="font-mono text-sm text-red-400">
                    -R$ {fmt(result.impostoAPagar || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Aliquota</span>
                  <span className="font-mono text-xs">{((result.aliquota || 0) * 100).toFixed(1)}%</span>
                </div>
              </>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <span className="text-sm font-medium">Lucro Liquido</span>
              <span className={`font-mono text-lg font-bold ${(result.lucroLiquidoPosImposto || 0) >= 0 ? "text-emerald-500" : "text-red-400"}`}>
                R$ {fmt(result.lucroLiquidoPosImposto || 0)}
              </span>
            </div>

            {result.effectiveTaxRate > 0 && (
              <p className="text-[10px] text-muted-foreground">
                Taxa efetiva: {result.effectiveTaxRate?.toFixed(1)}%
              </p>
            )}

            {result.interpretation && (
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{result.interpretation}</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function YearSummaryCard() {
  const year = new Date().getFullYear();
  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/tax/year-summary", year],
    queryFn: async () => { const r = await authFetch(`/api/v1/tax/year-summary/${year}`); return r.json(); },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Historico Mensal</CardTitle></CardHeader>
        <CardContent><div className="animate-pulse h-40 bg-muted rounded" /></CardContent>
      </Card>
    );
  }

  if (!data) return null;

  return (
    <Card data-testid="card-year-summary">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          Historico Mensal ({data.year})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 text-muted-foreground font-normal">Mes</th>
                <th className="text-right py-2 text-muted-foreground font-normal">Vendas</th>
                <th className="text-right py-2 text-muted-foreground font-normal">Lucro Trib.</th>
                <th className="text-right py-2 text-muted-foreground font-normal">IR</th>
                <th className="text-center py-2 text-muted-foreground font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.months?.map((m: any) => (
                <tr key={m.month} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="py-2 font-mono">{m.month}</td>
                  <td className="py-2 text-right font-mono">R$ {fmt(m.vendas)}</td>
                  <td className="py-2 text-right font-mono">R$ {fmt(m.lucroTributavel)}</td>
                  <td className={`py-2 text-right font-mono ${m.irPago > 0 ? "text-red-400" : ""}`}>
                    R$ {fmt(m.irPago)}
                  </td>
                  <td className="py-2 text-center">
                    {m.vendas > 0 ? (
                      m.darfPaid ? (
                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-500 border-emerald-500/30">Pago</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] bg-red-500/10 text-red-400 border-red-500/30">Pendente</Badge>
                      )
                    ) : (
                      <span className="text-muted-foreground/40">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border font-medium">
                <td className="py-2">Total</td>
                <td className="py-2 text-right font-mono">R$ {fmt(data.totals?.totalVendas || 0)}</td>
                <td className="py-2 text-right font-mono">R$ {fmt(data.totals?.totalLucroTributavel || 0)}</td>
                <td className="py-2 text-right font-mono text-red-400">R$ {fmt(data.totals?.totalIrPago || 0)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TaxPage() {
  return (
    <div className="space-y-6 pb-8" data-testid="page-tax">
      <div>
        <h1 className="text-2xl font-bold font-heading tracking-tight" data-testid="text-page-title">
          Painel Fiscal
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Controle tributario dos seus investimentos
        </p>
      </div>

      <DisclaimerBanner />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlySummaryCard />
        <DARFCard />
      </div>

      <PrejuizoCard />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <OptimizationCard />
        <SimulatorCard />
      </div>

      <YearSummaryCard />

      <DisclaimerFooter />
    </div>
  );
}
