import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import { Sparkline } from "@/components/terminal/sparkline";
import { EmptyState } from "@/components/terminal/empty-state";
import { SkeletonLoader } from "@/components/terminal/skeleton-loader";
import { Plus, Trash2, Loader2, ArrowRight } from "lucide-react";
import type { Portfolio } from "@shared/schema";

function genSparkData(): number[] {
  const d: number[] = [];
  let v = 50;
  for (let i = 0; i < 20; i++) { v += (Math.random() - 0.45) * 4; d.push(v); }
  return d;
}

export default function PortfoliosPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data: portfolios, isLoading } = useQuery<Portfolio[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/portfolios");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", "/api/v1/portfolios", { name, description: description || null });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/dashboard"] });
      setOpen(false);
      setName("");
      setDescription("");
      toast({ title: "Carteira criada", description: "Sua nova carteira esta pronta." });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("DELETE", `/api/v1/portfolios/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/dashboard"] });
      toast({ title: "Removida", description: "Carteira removida com sucesso." });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-32" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <SkeletonLoader key={i} variant="card" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-foreground" data-testid="text-portfolios-title">Carteiras</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-create-portfolio">
              <Plus className="w-4 h-4 mr-1.5" />
              Nova Carteira
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Nova Carteira</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Nome da Carteira</Label>
                <Input
                  placeholder="Ex: Acoes Brasileiras"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="bg-card"
                  data-testid="input-portfolio-name"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Descricao (opcional)</Label>
                <Textarea
                  placeholder="Descricao da carteira..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="bg-card resize-none"
                  data-testid="input-portfolio-description"
                />
              </div>
              <Button type="submit" className="w-full" disabled={createMutation.isPending} data-testid="button-submit-portfolio">
                {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar Carteira"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {(!portfolios || portfolios.length === 0) ? (
        <EmptyState
          title="Nenhuma carteira ainda"
          description="Crie sua primeira carteira para comecar a monitorar seus investimentos com recomendacoes automaticas."
          actionLabel="Criar Carteira"
          onAction={() => setOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {portfolios.map((p) => {
            const currentValue = parseFloat(p.currentValue || "0");
            const totalInvested = parseFloat(p.totalInvested || "0");
            const returnPct = parseFloat(p.overallReturnPct || "0");
            const isPositive = returnPct >= 0;
            const sparkData = genSparkData();

            return (
              <div
                key={p.id}
                className="group rounded-lg border border-border bg-card p-6 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-border/80"
                onClick={() => navigate(`/portfolios/${p.id}`)}
                data-testid={`card-portfolio-${p.id}`}
              >
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground truncate">{p.name}</h3>
                    {p.description && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{p.description}</p>
                    )}
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(p.id); }}
                    data-testid={`button-delete-portfolio-${p.id}`}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                  </Button>
                </div>

                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-lg font-mono font-semibold text-foreground">{formatCurrency(currentValue)}</p>
                    <p className={`text-xs font-mono font-medium mt-1 ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
                      {formatPercent(returnPct)}
                    </p>
                  </div>
                  <Sparkline data={sparkData} color={isPositive ? "#34D399" : "#F87171"} width={80} height={28} />
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-border text-[11px] text-muted-foreground">
                  <span>Investido: {formatCurrency(totalInvested)}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
