import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, Shield, BarChart3, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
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
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden items-center justify-center bg-primary/5">
        <div className="relative z-10 max-w-lg px-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-md bg-primary flex items-center justify-center">
              <TrendingUp className="w-7 h-7 text-primary-foreground" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">InvestMonitor</h1>
          </div>
          <h2 className="text-2xl font-semibold text-foreground mb-4">
            Monitoramento Inteligente de Carteira
          </h2>
          <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
            Acompanhe seus investimentos em tempo real com analise tecnica,
            fundamentalista e de sentimento de mercado. Receba recomendacoes
            automaticas para maximizar seus retornos.
          </p>
          <div className="grid grid-cols-1 gap-4">
            <div className="flex items-center gap-3 text-foreground">
              <div className="w-10 h-10 rounded-md bg-chart-1/10 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-chart-1" />
              </div>
              <div>
                <p className="font-medium">Analise Tecnica</p>
                <p className="text-sm text-muted-foreground">RSI, MACD, Bollinger e mais</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-foreground">
              <div className="w-10 h-10 rounded-md bg-chart-2/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-chart-2" />
              </div>
              <div>
                <p className="font-medium">Recomendacoes Automaticas</p>
                <p className="text-sm text-muted-foreground">MANTER, RETIRAR ou REBALANCEAR</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-foreground">
              <div className="w-10 h-10 rounded-md bg-chart-3/10 flex items-center justify-center">
                <Shield className="w-5 h-5 text-chart-3" />
              </div>
              <div>
                <p className="font-medium">Gestao de Risco</p>
                <p className="text-sm text-muted-foreground">Stop Loss e Take Profit automaticos</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-md bg-primary flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">InvestMonitor</h1>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login" data-testid="tab-login">Entrar</TabsTrigger>
              <TabsTrigger value="register" data-testid="tab-register">Criar Conta</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <Card>
                <CardHeader>
                  <CardTitle>Bem-vindo de volta</CardTitle>
                  <CardDescription>Entre com suas credenciais para acessar sua carteira</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        placeholder="seu@email.com"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                        data-testid="input-login-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password">Senha</Label>
                      <Input
                        id="login-password"
                        type="password"
                        placeholder="Sua senha"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                        data-testid="input-login-password"
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={loading} data-testid="button-login">
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Entrar"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="register">
              <Card>
                <CardHeader>
                  <CardTitle>Criar Conta</CardTitle>
                  <CardDescription>Registre-se para comecar a monitorar seus investimentos</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="reg-name">Nome</Label>
                      <Input
                        id="reg-name"
                        type="text"
                        placeholder="Seu nome"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                        data-testid="input-register-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-email">Email</Label>
                      <Input
                        id="reg-email"
                        type="email"
                        placeholder="seu@email.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                        data-testid="input-register-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-password">Senha</Label>
                      <Input
                        id="reg-password"
                        type="password"
                        placeholder="Minimo 6 caracteres"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required
                        minLength={6}
                        data-testid="input-register-password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reg-profile">Perfil de Risco</Label>
                      <Select value={regProfile} onValueChange={setRegProfile}>
                        <SelectTrigger data-testid="select-risk-profile">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="CONSERVADOR">Conservador</SelectItem>
                          <SelectItem value="MODERADO">Moderado</SelectItem>
                          <SelectItem value="AGRESSIVO">Agressivo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading} data-testid="button-register">
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Criar Conta"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
