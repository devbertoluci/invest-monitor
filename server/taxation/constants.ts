export const ACOES_BR_ALIQUOTA_SWING_TRADE = 0.15;
export const ACOES_BR_ALIQUOTA_DAY_TRADE = 0.20;
export const ACOES_BR_ISENCAO_MENSAL_VENDAS = 20_000;
export const ACOES_BR_IRRF_SWING_TRADE = 0.00005;
export const ACOES_BR_IRRF_DAY_TRADE = 0.01;

export const FII_ALIQUOTA_GANHO_CAPITAL = 0.20;
export const FII_RENDIMENTOS_ISENTOS = true;

export const ETF_ALIQUOTA_RENDA_VARIAVEL = 0.15;
export const ETF_ALIQUOTA_RENDA_FIXA = 0.15;

export const CRIPTO_ALIQUOTA = 0.15;
export const CRIPTO_ISENCAO_MENSAL_VENDAS = 35_000;
export const CRIPTO_TABELA_PROGRESSIVA: [number, number][] = [
  [5_000_000, 0.15],
  [10_000_000, 0.175],
  [30_000_000, 0.20],
  [Infinity, 0.225],
];

export const ACOES_US_ALIQUOTA_GANHO_CAPITAL = 0.15;
export const ACOES_US_ISENCAO_MENSAL_VENDAS = 35_000;
export const ACOES_US_DIVIDENDO_RETIDO_FONTE_US = 0.30;

export const RENDA_FIXA_TABELA_REGRESSIVA: [number, number][] = [
  [180, 0.225],
  [360, 0.20],
  [720, 0.175],
  [Infinity, 0.15],
];

export const RENDA_FIXA_TIPOS_ISENTOS = ["LCI", "LCA", "CRI", "CRA", "DEBENTURE_INCENTIVADA"];

export const DARF_CODIGO_ACOES = "6015";
export const DARF_CODIGO_FII = "6015";
export const DARF_CODIGO_CRIPTO = "4600";
export const DARF_VALOR_MINIMO = 10.00;

export const TAX_DISCLAIMER = "Calculos tributarios sao estimativas para fins informativos. Nao substituem orientacao de contador ou consultor tributario. Consulte um profissional para sua declaracao de IR.";
