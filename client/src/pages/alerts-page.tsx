import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { EmptyState } from "@/components/terminal/empty-state";
import { SkeletonLoader } from "@/components/terminal/skeleton-loader";
import { timeAgo } from "@/lib/formatters";
import { Plus, Trash2, Loader2 } from "lucide-react";
import type { Alert, Asset, Portfolio } from "@shared/schema";

const alertTypeLabels: Record<string, string> = {
  PRICE_TARGET: "Preco Alvo",
  STOP_LOSS: "Stop Loss",
  TAKE_PROFIT: "Take Profit",
  RECOMMENDATION_CHANGE: "Mudanca de Rec.",
};

export default function AlertsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "timeline">("list");
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [alertType, setAlertType] = useState("PRICE_TARGET");
  const [message, setMessage] = useState("");

  const { data: alerts, isLoading } = useQuery<Alert[]>({
    queryKey: ["/api/v1/alerts"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/alerts");
      return res.json();
    },
  });

  const { data: portfolios } = useQuery<Portfolio[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/portfolios");
      return res.json();
    },
  });

  const { data: allAssets } = useQuery<{ portfolioId: string; assets: Asset[] }[]>({
    queryKey: ["/api/v1/all-portfolio-assets"],
    queryFn: async () => {
      if (!portfolios) return [];
      const results = [];
      for (const p of portfolios) {
        const res = await authApiRequest("GET", `/api/v1/portfolios/${p.id}/assets`);
        const assets = await res.json();
        results.push({ portfolioId: p.id, assets });
      }
      return results;
    },
    enabled: !!portfolios && portfolios.length > 0,
  });

  const flatAssets = allAssets?.flatMap((p) => p.assets) || [];

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", "/api/v1/alerts", {
        assetId: selectedAssetId,
        alertType,
        message,
        condition: {},
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/alerts"] });
      setOpen(false);
      setMessage("");
      setSelectedAssetId("");
      toast({ title: "Alerta criado" });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("DELETE", `/api/v1/alerts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/alerts"] });
      toast({ title: "Alerta removido" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-4">
        <div className="h-8 w-32" />
        {[1, 2, 3].map((i) => <SkeletonLoader key={i} variant="card" />)}
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-foreground" data-testid="text-alerts-title">Alertas</h1>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 bg-muted rounded-md p-0.5">
            <button
              className={`px-2.5 py-1 text-[11px] font-medium rounded-sm transition-colors ${viewMode === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
              onClick={() => setViewMode("list")}
              data-testid="button-view-list"
            >
              Lista
            </button>
            <button
              className={`px-2.5 py-1 text-[11px] font-medium rounded-sm transition-colors ${viewMode === "timeline" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
              onClick={() => setViewMode("timeline")}
              data-testid="button-view-timeline"
            >
              Timeline
            </button>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" disabled={flatAssets.length === 0} data-testid="button-create-alert">
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Novo Alerta
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Criar Alerta</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Ativo</Label>
                  <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
                    <SelectTrigger className="bg-card" data-testid="select-alert-asset">
                      <SelectValue placeholder="Selecione um ativo" />
                    </SelectTrigger>
                    <SelectContent>
                      {flatAssets.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.ticker}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Tipo de Alerta</Label>
                  <Select value={alertType} onValueChange={setAlertType}>
                    <SelectTrigger className="bg-card" data-testid="select-alert-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PRICE_TARGET">Preco Alvo</SelectItem>
                      <SelectItem value="STOP_LOSS">Stop Loss</SelectItem>
                      <SelectItem value="TAKE_PROFIT">Take Profit</SelectItem>
                      <SelectItem value="RECOMMENDATION_CHANGE">Mudanca de Recomendacao</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Mensagem</Label>
                  <Input
                    placeholder="Ex: Notificar quando PETR4 atingir R$ 40"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                    className="bg-card"
                    data-testid="input-alert-message"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={createMutation.isPending || !selectedAssetId} data-testid="button-submit-alert">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar Alerta"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {(!alerts || alerts.length === 0) ? (
        <EmptyState
          title="Nenhum alerta"
          description={flatAssets.length === 0
            ? "Adicione ativos em uma carteira para criar alertas."
            : "Crie alertas para ser notificado sobre seus investimentos."
          }
        />
      ) : viewMode === "list" ? (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="flex items-center justify-between gap-3 p-4 rounded-lg border border-border bg-card/30 hover:bg-card/50 transition-colors"
              data-testid={`card-alert-${alert.id}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${alert.isTriggered ? "bg-emerald-400" : "bg-amber-400"}`} />
                <div className="min-w-0">
                  <p className="text-sm text-foreground">{alert.message}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 bg-muted rounded">
                      {alertTypeLabels[alert.alertType] || alert.alertType}
                    </span>
                    <span className={`text-[10px] font-mono ${alert.isTriggered ? "text-emerald-400" : "text-muted-foreground"}`}>
                      {alert.isTriggered ? "Disparado" : "Ativo"}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {alert.createdAt ? timeAgo(alert.createdAt) : ""}
                    </span>
                  </div>
                </div>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 flex-shrink-0"
                onClick={() => deleteMutation.mutate(alert.id)}
                data-testid={`button-delete-alert-${alert.id}`}
              >
                <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative pl-6">
          <div className="absolute left-2.5 top-0 bottom-0 w-px bg-border" />
          {alerts.map((alert) => (
            <div key={alert.id} className="relative pb-6 last:pb-0" data-testid={`card-alert-${alert.id}`}>
              <div className={`absolute left-[-14px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-background ${
                alert.isTriggered ? "bg-emerald-400" : "bg-amber-400"
              }`} />
              <div className="flex items-start justify-between gap-3 ml-4">
                <div>
                  <p className="text-sm text-foreground">{alert.message}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {alertTypeLabels[alert.alertType]}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {alert.createdAt ? timeAgo(alert.createdAt) : ""}
                    </span>
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 flex-shrink-0"
                  onClick={() => deleteMutation.mutate(alert.id)}
                  data-testid={`button-delete-alert-${alert.id}`}
                >
                  <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
