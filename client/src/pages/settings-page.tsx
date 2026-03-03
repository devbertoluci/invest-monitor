import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Moon, Sun, Activity, Zap, ZapOff } from "lucide-react";

const riskProfiles = [
  {
    value: "CONSERVADOR",
    label: "Conservador",
    description: "Prioriza seguranca e preservacao de capital. Menor exposicao a risco.",
  },
  {
    value: "MODERADO",
    label: "Moderado",
    description: "Equilibrio entre seguranca e crescimento. Risco moderado.",
  },
  {
    value: "AGRESSIVO",
    label: "Agressivo",
    description: "Busca maximizar retornos. Maior tolerancia a volatilidade.",
  },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [selectedProfile, setSelectedProfile] = useState(user?.riskProfile || "MODERADO");

  return (
    <div className="p-6 lg:p-10 max-w-3xl mx-auto space-y-10">
      <h1 className="text-xl font-semibold text-foreground" data-testid="text-settings-title">Configuracoes</h1>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Perfil</h2>
        <div className="rounded-lg border border-border p-5 space-y-3">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center" data-testid="avatar-user">
              <span className="text-lg font-semibold text-muted-foreground">
                {user?.name?.charAt(0)?.toUpperCase() || "U"}
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground" data-testid="text-user-name">{user?.name}</p>
              <p className="text-xs text-muted-foreground font-mono" data-testid="text-user-email">{user?.email}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Perfil de Risco</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {riskProfiles.map((profile) => (
            <button
              key={profile.value}
              className={`rounded-lg border p-4 text-left transition-all ${
                selectedProfile === profile.value
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-border/80 bg-card/30"
              }`}
              onClick={() => setSelectedProfile(profile.value)}
              data-testid={`button-profile-${profile.value.toLowerCase()}`}
            >
              <p className={`text-sm font-semibold mb-1 ${
                selectedProfile === profile.value ? "text-primary" : "text-foreground"
              }`}>
                {profile.label}
              </p>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{profile.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Aparencia</h2>
        <div className="rounded-lg border border-border p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {theme === "dark" ? <Moon className="w-4 h-4 text-muted-foreground" /> : <Sun className="w-4 h-4 text-muted-foreground" />}
              <div>
                <p className="text-sm font-medium text-foreground">
                  {theme === "dark" ? "Modo Escuro" : "Modo Claro"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {theme === "dark" ? "Terminal financeiro classico" : "Modo claro para ambientes iluminados"}
                </p>
              </div>
            </div>
            <Switch
              checked={theme === "dark"}
              onCheckedChange={toggleTheme}
              data-testid="switch-theme"
            />
          </div>
        </div>
      </section>

      <ProviderHealthSection />

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Notificacoes</h2>
        <div className="rounded-lg border border-border divide-y divide-border">
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-medium text-foreground">Email</p>
              <p className="text-[11px] text-muted-foreground">Receba alertas por email</p>
            </div>
            <Switch data-testid="switch-email-notifications" />
          </div>
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-medium text-foreground">Webhook</p>
              <p className="text-[11px] text-muted-foreground">Integre com sistemas externos</p>
            </div>
            <Switch data-testid="switch-webhook-notifications" />
          </div>
        </div>
      </section>
    </div>
  );
}

const healthColors: Record<string, string> = {
  healthy: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  degraded: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  unhealthy: "bg-red-500/20 text-red-400 border-red-500/30",
  circuit_open: "bg-red-500/20 text-red-400 border-red-500/30",
};

const healthLabels: Record<string, string> = {
  healthy: "Saudavel",
  degraded: "Degradado",
  unhealthy: "Indisponivel",
  circuit_open: "Circuit Aberto",
};

const providerNames: Record<string, string> = {
  brapi: "Brapi (B3)",
  coingecko: "CoinGecko (Cripto)",
  bcb: "Banco Central",
  yfinance: "Yahoo Finance",
};

function ProviderHealthSection() {
  const { data: healthData, isLoading } = useQuery<any>({
    queryKey: ["/api/v1/market/health"],
    queryFn: async () => {
      const res = await fetch("/api/v1/market/health");
      if (!res.ok) throw new Error("Failed to fetch health");
      return res.json();
    },
    refetchInterval: 30000,
  });

  return (
    <section className="space-y-4" data-testid="section-provider-health">
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Provedores de Dados</h2>
      </div>
      <div className="rounded-lg border border-border divide-y divide-border">
        {isLoading ? (
          <div className="p-4 text-sm text-muted-foreground">Carregando status...</div>
        ) : healthData?.providers ? (
          Object.entries(healthData.providers).map(([key, status]: [string, any]) => (
            <div key={key} className="flex items-center justify-between p-4" data-testid={`provider-${key}`}>
              <div className="flex items-center gap-3">
                {status.health === "healthy" ? (
                  <Zap className="w-4 h-4 text-emerald-400" />
                ) : (
                  <ZapOff className="w-4 h-4 text-red-400" />
                )}
                <div>
                  <p className="text-sm font-medium text-foreground">{providerNames[key] || key}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">
                    {status.latencyMs}ms | {status.successRate1h}% sucesso | CB: {status.circuitState}
                  </p>
                </div>
              </div>
              <Badge variant="outline" className={healthColors[status.health] || healthColors.unhealthy}>
                {healthLabels[status.health] || status.health}
              </Badge>
            </div>
          ))
        ) : (
          <div className="p-4 text-sm text-muted-foreground">Sem dados de provedores</div>
        )}
        {healthData?.cache && (
          <div className="p-3 text-[10px] font-mono text-muted-foreground flex gap-4" data-testid="cache-stats">
            <span>Cache L1: {healthData.cache.l1Size} itens</span>
            <span>Cache L2: {healthData.cache.l2Size} itens</span>
            <span>Stale: {healthData.cache.staleSize} itens</span>
          </div>
        )}
      </div>
    </section>
  );
}
