import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Bell, Trash2, BellOff, Loader2, CheckCircle } from "lucide-react";
import type { Alert, Asset, Portfolio } from "@shared/schema";

export default function AlertsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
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
      toast({ title: "Sucesso", description: "Alerta criado!" });
    },
    onError: (err: any) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("DELETE", `/api/v1/alerts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/alerts"] });
      toast({ title: "Sucesso", description: "Alerta removido" });
    },
  });

  const alertTypeLabels: Record<string, string> = {
    PRICE_TARGET: "Preco Alvo",
    STOP_LOSS: "Stop Loss",
    TAKE_PROFIT: "Take Profit",
    RECOMMENDATION_CHANGE: "Mudanca de Recomendacao",
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-32" />
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-alerts-title">Alertas</h1>
          <p className="text-muted-foreground text-sm mt-1">Configure alertas para seus ativos</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-alert" disabled={flatAssets.length === 0}>
              <Plus className="w-4 h-4 mr-2" />
              Novo Alerta
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Alerta</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-4">
              <div className="space-y-2">
                <Label>Ativo</Label>
                <Select value={selectedAssetId} onValueChange={setSelectedAssetId}>
                  <SelectTrigger data-testid="select-alert-asset">
                    <SelectValue placeholder="Selecione um ativo" />
                  </SelectTrigger>
                  <SelectContent>
                    {flatAssets.map((a) => (
                      <SelectItem key={a.id} value={a.id}>{a.ticker}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tipo de Alerta</Label>
                <Select value={alertType} onValueChange={setAlertType}>
                  <SelectTrigger data-testid="select-alert-type">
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
              <div className="space-y-2">
                <Label>Mensagem</Label>
                <Input
                  placeholder="Ex: Notificar quando PETR4 atingir R$ 40"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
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

      {(!alerts || alerts.length === 0) ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BellOff className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">Nenhum alerta</h3>
            <p className="text-muted-foreground text-sm">
              {flatAssets.length === 0
                ? "Adicione ativos em uma carteira para criar alertas"
                : "Crie alertas para ser notificado sobre seus investimentos"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <Card key={alert.id} data-testid={`card-alert-${alert.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0 ${
                      alert.isTriggered ? "bg-green-500/10" : "bg-chart-4/10"
                    }`}>
                      {alert.isTriggered ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <Bell className="w-5 h-5 text-chart-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{alert.message}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="secondary" className="text-[10px]">
                          {alertTypeLabels[alert.alertType] || alert.alertType}
                        </Badge>
                        <Badge variant={alert.isTriggered ? "default" : "outline"} className="text-[10px]">
                          {alert.isTriggered ? "Disparado" : "Ativo"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteMutation.mutate(alert.id)}
                    data-testid={`button-delete-alert-${alert.id}`}
                  >
                    <Trash2 className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
