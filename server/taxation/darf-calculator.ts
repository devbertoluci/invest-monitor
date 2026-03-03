import type { DARFInfo, TaxCalculationResult } from "./types";
import {
  DARF_CODIGO_ACOES,
  DARF_CODIGO_FII,
  DARF_CODIGO_CRIPTO,
  DARF_VALOR_MINIMO,
} from "./constants";

function getLastBusinessDay(year: number, month: number): string {
  let d = new Date(year, month, 0);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() - 1);
  }
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export function calculateDARFs(
  month: string,
  taxResults: TaxCalculationResult[],
): DARFInfo[] {
  const darfs: DARFInfo[] = [];
  const [yearStr, monthStr] = month.split("-");
  const year = parseInt(yearStr);
  const mon = parseInt(monthStr);

  const nextMonth = mon === 12 ? 1 : mon + 1;
  const nextYear = mon === 12 ? year + 1 : year;
  const vencimento = getLastBusinessDay(nextYear, nextMonth);
  const periodoApuracao = `${monthStr}/${yearStr}`;

  let impostoAcoes = 0;
  let impostoFii = 0;
  let impostoCripto = 0;
  const acoesClasses: Set<string> = new Set();
  const fiiClasses: Set<string> = new Set();
  const criptoClasses: Set<string> = new Set();

  for (const r of taxResults) {
    if (r.isExempt || r.impostoAPagar <= 0) continue;

    const cls = r.transaction.assetClass;
    if (cls === "acoes_br" || cls === "etf_rv" || cls === "etf_rf" || cls === "acoes_us" || cls === "bdr") {
      impostoAcoes += r.impostoAPagar;
      acoesClasses.add(cls);
    } else if (cls === "fii") {
      impostoFii += r.impostoAPagar;
      fiiClasses.add(cls);
    } else if (cls === "cripto") {
      impostoCripto += r.impostoAPagar;
      criptoClasses.add(cls);
    }
  }

  if (impostoAcoes > 0) {
    darfs.push({
      codigo: DARF_CODIGO_ACOES,
      descricao: "IR sobre operacoes em bolsa",
      periodoApuracao,
      vencimento,
      valorPrincipal: Math.round(impostoAcoes * 100) / 100,
      assetClassesIncluded: Array.from(acoesClasses),
      acimaMinimo: impostoAcoes >= DARF_VALOR_MINIMO,
    });
  }

  if (impostoFii > 0) {
    darfs.push({
      codigo: DARF_CODIGO_FII,
      descricao: "IR sobre ganho de capital em FIIs",
      periodoApuracao,
      vencimento,
      valorPrincipal: Math.round(impostoFii * 100) / 100,
      assetClassesIncluded: Array.from(fiiClasses),
      acimaMinimo: impostoFii >= DARF_VALOR_MINIMO,
    });
  }

  if (impostoCripto > 0) {
    darfs.push({
      codigo: DARF_CODIGO_CRIPTO,
      descricao: "IR sobre ganho de capital em criptoativos",
      periodoApuracao,
      vencimento,
      valorPrincipal: Math.round(impostoCripto * 100) / 100,
      assetClassesIncluded: Array.from(criptoClasses),
      acimaMinimo: impostoCripto >= DARF_VALOR_MINIMO,
    });
  }

  return darfs;
}
