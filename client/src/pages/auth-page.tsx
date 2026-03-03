import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function AuthPage() {
  const [, navigate] = useLocation();
  const { login, register } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regProfile, setRegProfile] = useState("MODERADO");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(loginEmail, loginPassword);
      navigate("/dashboard");
    } catch (err: unknown) {
      toast({ title: "Erro", description: (err as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(regEmail, regPassword, regName, regProfile);
      navigate("/dashboard");
    } catch (err: unknown) {
      toast({ title: "Erro", description: (err as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center border-r border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
        <div className="relative z-10 max-w-lg px-12">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-10 h-10 rounded-md bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-sm font-mono">IM</span>
            </div>
            <h1 className="text-2xl font-semibold text-foreground tracking-tight">InvestMonitor</h1>
          </div>

          <h2 className="text-3xl font-serif font-semibold text-foreground mb-4 leading-tight">
            Terminal de Monitoramento de Carteira
          </h2>
          <p className="text-muted-foreground text-base mb-10 leading-relaxed">
            Acompanhe seus investimentos com analise tecnica, fundamentalista
            e de sentimento. Recomendacoes automaticas para otimizar retornos.
          </p>

          <div className="space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-1 h-1 rounded-full bg-primary mt-2.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">Analise em 3 Pilares</p>
                <p className="text-xs text-muted-foreground mt-0.5">Tecnica (RSI, MACD), Fundamentalista (P/L, ROE) e Sentimento</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-1 h-1 rounded-full bg-emerald-400 mt-2.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">Recomendacoes Inteligentes</p>
                <p className="text-xs text-muted-foreground mt-0.5">MANTER, RETIRAR ou REBALANCEAR com nivel de confianca</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="w-1 h-1 rounded-full bg-amber-400 mt-2.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground">Gestao de Risco</p>
                <p className="text-xs text-muted-foreground mt-0.5">Stop Loss, Take Profit, Sharpe Ratio e volatilidade</p>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-border">
            <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
              <span className="text-primary">$</span>
              <span>demo@investmonitor.com / demo123</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-3 mb-10 justify-center">
            <div className="w-9 h-9 rounded-md bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xs font-mono">IM</span>
            </div>
            <h1 className="text-xl font-semibold text-foreground tracking-tight">InvestMonitor</h1>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-8 bg-muted/50">
              <TabsTrigger value="login" data-testid="tab-login" className="text-xs">Entrar</TabsTrigger>
              <TabsTrigger value="register" data-testid="tab-register" className="text-xs">Criar Conta</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-xs text-muted-foreground">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    className="h-10 bg-card border-border"
                    data-testid="input-login-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-password" className="text-xs text-muted-foreground">Senha</Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="Sua senha"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    className="h-10 bg-card border-border"
                    data-testid="input-login-password"
                  />
                </div>
                <Button type="submit" className="w-full h-10" disabled={loading} data-testid="button-login">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Entrar"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name" className="text-xs text-muted-foreground">Nome</Label>
                  <Input
                    id="reg-name"
                    type="text"
                    placeholder="Seu nome"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                    className="h-10 bg-card border-border"
                    data-testid="input-register-name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email" className="text-xs text-muted-foreground">Email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    className="h-10 bg-card border-border"
                    data-testid="input-register-email"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password" className="text-xs text-muted-foreground">Senha</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    placeholder="Minimo 6 caracteres"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    minLength={6}
                    className="h-10 bg-card border-border"
                    data-testid="input-register-password"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reg-profile" className="text-xs text-muted-foreground">Perfil de Risco</Label>
                  <Select value={regProfile} onValueChange={setRegProfile}>
                    <SelectTrigger className="h-10 bg-card border-border" data-testid="select-risk-profile">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CONSERVADOR">Conservador</SelectItem>
                      <SelectItem value="MODERADO">Moderado</SelectItem>
                      <SelectItem value="AGRESSIVO">Agressivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full h-10" disabled={loading} data-testid="button-register">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar Conta"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
