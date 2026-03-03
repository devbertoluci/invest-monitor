import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  Briefcase,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Trash2,
  Loader2,
} from "lucide-react";
import type { Portfolio } from "@shared/schema";

function formatCurrency(val: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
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
      toast({ title: "Sucesso", description: "Carteira criada com sucesso!" });
    },
    onError: (err: any) => {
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
      toast({ title: "Sucesso", description: "Carteira removida" });
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="text-portfolios-title">Carteiras</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie suas carteiras de investimento</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-portfolio">
              <Plus className="w-4 h-4 mr-2" />
              Nova Carteira
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Nova Carteira</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="portfolio-name">Nome da Carteira</Label>
                <Input
                  id="portfolio-name"
                  placeholder="Ex: Acoes Brasileiras"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  data-testid="input-portfolio-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="portfolio-desc">Descricao (opcional)</Label>
                <Textarea
                  id="portfolio-desc"
                  placeholder="Descricao da carteira..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
        <Card>
          <CardContent className="py-16 text-center">
            <div className="w-16 h-16 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Nenhuma carteira ainda</h3>
            <p className="text-muted-foreground text-sm mb-4">Crie sua primeira carteira para comecar a monitorar seus investimentos</p>
            <Button onClick={() => setOpen(true)} data-testid="button-empty-create">
              <Plus className="w-4 h-4 mr-2" />
              Criar Carteira
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {portfolios.map((p) => {
            const totalInvested = parseFloat(p.totalInvested || "0");
            const currentValue = parseFloat(p.currentValue || "0");
            const returnPct = parseFloat(p.overallReturnPct || "0");
            const isPositive = returnPct >= 0;
            return (
              <Card key={p.id} className="group hover-elevate cursor-pointer" data-testid={`card-portfolio-${p.id}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <CardTitle className="text-base truncate">{p.name}</CardTitle>
                      {p.description && (
                        <CardDescription className="text-xs mt-1 line-clamp-1">{p.description}</CardDescription>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(p.id); }}
                      data-testid={`button-delete-portfolio-${p.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3" onClick={() => navigate(`/portfolios/${p.id}`)}>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Valor Atual</p>
                      <p className="text-xl font-bold text-foreground">{formatCurrency(currentValue)}</p>
                    </div>
                    <Badge variant={isPositive ? "default" : "destructive"}>
                      {isPositive ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                      {isPositive ? "+" : ""}{returnPct.toFixed(1)}%
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>Investido: {formatCurrency(totalInvested)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
