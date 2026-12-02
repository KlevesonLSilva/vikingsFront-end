const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL_DETALHADO = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

/** R$ 1.234,56 */
export function brl(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : BRL.format(v);
}

/** Custos unitarios com ate 4 casas (ex.: R$ 0,0825 por ml). */
export function brlUnitario(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : BRL_DETALHADO.format(v);
}

/** Eixos: R$ inteiro abaixo de 10 mil; compacto acima (R$ 12,5 mil / R$ 1,2 mi). */
export function brlEixo(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(v) >= 10_000) return `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 && v % 1 !== 0 ? 2 : 0 })}`;
}

/** Variacao percentual entre periodos; null quando a base e zero. */
export function variacao(atual: number, anterior: number): number | null {
  return anterior === 0 ? null : ((atual - anterior) / Math.abs(anterior)) * 100;
}

/** Quantidade com ate 3 casas decimais. */
export function qtd(v: number | null | undefined, sufixo = ''): string {
  if (v === null || v === undefined) return '—';
  const s = v.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return sufixo ? `${s} ${sufixo}` : s;
}

export function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

/** 12345678909 -> 123.456.789-09 */
export function formatarCpf(cpf: string | null | undefined): string {
  const d = (cpf ?? '').replace(/\D/g, '');
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (cpf ?? '');
}

/** Valida digitos verificadores do CPF (mesma regra do backend). */
export function cpfValido(cpf: string | null | undefined): boolean {
  const d = (cpf ?? '').replace(/\D/g, '');
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

/** Normaliza texto para busca sem acento/caixa. */
export function normalizar(s: string | null | undefined): string {
  return (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Encaixa os digitos nos "0" do padrao ("(00) 00000-0000"); para quando os digitos acabam. */
export function aplicarPadrao(digitos: string, padrao: string): string {
  let out = '';
  let i = 0;
  for (const ch of padrao) {
    if (i >= digitos.length) break;
    out += ch === '0' ? digitos[i++] : ch;
  }
  return out;
}

/** DDD + numero: 10 digitos (fixo) ou 11 (celular). */
export function telefoneValido(tel: string | null | undefined): boolean {
  const d = (tel ?? '').replace(/\D/g, '');
  return (d.length === 10 || d.length === 11) && d[0] !== '0';
}

/** 61982815204 -> (61) 98281-5204 ; 6133334444 -> (61) 3333-4444 ; fora do padrao: como veio. */
export function formatarTelefone(tel: string | null | undefined): string {
  const d = (tel ?? '').replace(/\D/g, '');
  if (d.length === 11) return aplicarPadrao(d, '(00) 00000-0000');
  if (d.length === 10) return aplicarPadrao(d, '(00) 0000-0000');
  return tel ?? '';
}
