/** Atalhos de periodo usados nos filtros (relatorios, historico de compras...). */
export type PresetPeriodo = 'hoje' | '7d' | '30d' | 'mes' | 'mes-anterior' | 'tudo' | 'custom';

/** Datas AAAA-MM-DD inclusivas; null = sem limite (preset "tudo"). */
export interface PeriodoFiltro {
  preset: PresetPeriodo;
  de: string | null;
  ate: string | null;
}

/** AAAA-MM-DD no fuso local. */
export function isoLocal(d: Date): string {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function deIso(s: string): Date {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function somarDias(s: string, n: number): string {
  const d = deIso(s);
  d.setDate(d.getDate() + n);
  return isoLocal(d);
}

export function calcularPeriodo(p: PresetPeriodo): PeriodoFiltro {
  const hoje = new Date();
  const h = isoLocal(hoje);
  switch (p) {
    case 'hoje':
      return { preset: p, de: h, ate: h };
    case '7d':
      return { preset: p, de: somarDias(h, -6), ate: h };
    case '30d':
      return { preset: p, de: somarDias(h, -29), ate: h };
    case 'mes-anterior':
      return {
        preset: p,
        de: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)),
        ate: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 0)),
      };
    case 'tudo':
      return { preset: p, de: null, ate: null };
    default:
      return { preset: 'mes', de: isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: h };
  }
}

/** "01/12/2026" ou "01/12/2026 a 07/12/2026" (ou "Todo o período"). */
export function rotuloPeriodo(p: Pick<PeriodoFiltro, 'de' | 'ate'>): string {
  if (!p.de && !p.ate) return 'Todo o período';
  const f = (s: string) => deIso(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (p.de && p.ate) return p.de === p.ate ? f(p.de) : `${f(p.de)} a ${f(p.ate)}`;
  return p.de ? `desde ${f(p.de)}` : `até ${f(p.ate!)}`;
}
