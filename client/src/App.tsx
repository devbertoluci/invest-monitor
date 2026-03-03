import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { CommandPalette } from "@/components/terminal/command-palette";
import { ConnectionIndicator } from "@/components/terminal/connection-indicator";
import { EventToastHandler } from "@/components/terminal/event-toast-handler";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import DashboardPage from "@/pages/dashboard-page";
import PortfoliosPage from "@/pages/portfolios-page";
import PortfolioDetailPage from "@/pages/portfolio-detail-page";
import RecommendationsPage from "@/pages/recommendations-page";
import AlertsPage from "@/pages/alerts-page";
import SettingsPage from "@/pages/settings-page";
import BacktestPage from "@/pages/backtest-page";
import PortfolioIntelligencePage from "@/pages/portfolio-intelligence-page";
import RiskReportPage from "@/pages/risk-report-page";
import RulesPage from "@/pages/rules-page";
import TaxPage from "@/pages/tax-page";

function Breadcrumb() {
  const [location] = useLocation();
  const segments = location.split("/").filter(Boolean);
  const labels: Record<string, string> = {
    dashboard: "Dashboard",
    portfolios: "Carteiras",
    recommendations: "Recomendacoes",
    backtest: "Backtest",
    alerts: "Alertas",
    rules: "Regras",
    tax: "Fiscal",
    settings: "Configuracoes",
  };

  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="breadcrumb">
      {segments.map((seg, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-border">/</span>}
          <span className={i === segments.length - 1 ? "text-foreground font-medium" : ""}>
            {labels[seg] || seg}
          </span>
        </span>
      ))}
    </div>
  );
}

function AuthenticatedLayout() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-4 px-4 border-b border-border h-14 flex-shrink-0 z-50 sticky top-0 bg-background/80 backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <Breadcrumb />
            </div>
            <div className="flex items-center gap-2">
              <ConnectionIndicator />
              <CommandPalette />
            </div>
          </header>
          <main className="flex-1 overflow-y-auto">
            <Switch>
              <Route path="/dashboard" component={DashboardPage} />
              <Route path="/portfolios" component={PortfoliosPage} />
              <Route path="/portfolios/:id" component={PortfolioDetailPage} />
              <Route path="/portfolios/:id/intelligence" component={PortfolioIntelligencePage} />
              <Route path="/portfolios/:id/risk" component={RiskReportPage} />
              <Route path="/recommendations" component={RecommendationsPage} />
              <Route path="/backtest" component={BacktestPage} />
              <Route path="/alerts" component={AlertsPage} />
              <Route path="/rules" component={RulesPage} />
              <Route path="/tax" component={TaxPage} />
              <Route path="/settings" component={SettingsPage} />
              <Route path="/">
                <Redirect to="/dashboard" />
              </Route>
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppRouter() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-xs font-mono">IM</span>
          </div>
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-pulse"
                style={{ animationDelay: `${i * 200}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={AuthPage} />
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
    );
  }

  return (
    <>
      <EventToastHandler />
      <AuthenticatedLayout />
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <AppRouter />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
