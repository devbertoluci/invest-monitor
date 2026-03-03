export function formatCurrency(value: number, currency: string = "BRL"): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number, decimals: number = 2): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number, decimals: number = 2): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(2);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function timeAgo(date: string | Date): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHrs = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `ha ${diffMin}min`;
  if (diffHrs < 24) return `ha ${diffHrs}h`;
  if (diffDays < 7) return `ha ${diffDays}d`;
  return then.toLocaleDateString("pt-BR");
}

export function assetTypeLabel(type: string): string {
  const map: Record<string, string> = {
    ACAO_BR: "Acao BR",
    ACAO_US: "Acao US",
    FII: "FII",
    CRIPTO: "Cripto",
    RENDA_FIXA: "Renda Fixa",
    ETF: "ETF",
  };
  return map[type] || type;
}

export function assetTypeShort(type: string): string {
  const map: Record<string, string> = {
    ACAO_BR: "BR",
    ACAO_US: "US",
    FII: "FII",
    CRIPTO: "CRP",
    RENDA_FIXA: "RF",
    ETF: "ETF",
  };
  return map[type] || type;
}
