import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

export interface LineSeries {
  /** Identidade estavel (a cor segue a entidade, nunca a posicao). */
  id: string;
  nome: string;
  /** Token CSS, ex.: 'var(--viz-series-1)'. */
  cor: string;
  valores: number[];
}

/** Linha extra no tooltip, sem traco no grafico (ex.: lucro derivado). */
export interface LinhaExtra {
  nome: string;
  valores: number[];
}

const M = { top: 16, right: 84, bottom: 28, left: 72 };

/** Escala "bonita": maximo arredondado e passo limpo. */
function escala(max: number): { max: number; passo: number } {
  if (max <= 0) return { max: 1, passo: 0.25 };
  const bruto = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  const norm = bruto / mag;
  const passo = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  return { max: Math.ceil(max / passo) * passo, passo };
}

/**
 * Grafico de linhas (um eixo Y), responsivo, com crosshair + tooltip (mouse e teclado),
 * legenda e rotulo de valor no fim de cada linha (omitido quando colidiriam).
 */
@Component({
  selector: 'app-line-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // min-w-0 + overflow-hidden: a largura vem do container (medida via ResizeObserver), nunca do SVG
  host: { class: 'block w-full min-w-0 overflow-hidden' },
  template: `
    <!-- Legenda (>= 2 series): chave em linha, texto em token de texto -->
    @if (series().length > 1) {
      <ul class="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm" style="color: var(--viz-text-secondary)">
        @for (s of series(); track s.id) {
          <li class="flex items-center gap-2">
            <svg width="16" height="8" aria-hidden="true"><line x1="1" y1="4" x2="15" y2="4" [attr.stroke]="s.cor" stroke-width="2" stroke-linecap="round" /></svg>
            {{ s.nome }}
          </li>
        }
      </ul>
    }

    <div class="relative outline-none" tabindex="0" role="img" [attr.aria-label]="resumo()"
      (keydown)="teclado($event)" (blur)="foco.set(null)">
      <svg [attr.width]="largura()" [attr.height]="altura()" class="block select-none"
        (pointermove)="mover($event)" (pointerleave)="foco.set(null)">
        <!-- grade e eixo Y -->
        @for (t of ticksY(); track t.v) {
          <line [attr.x1]="M.left" [attr.x2]="largura() - M.right" [attr.y1]="t.y" [attr.y2]="t.y"
            [attr.stroke]="t.v === 0 ? 'var(--viz-baseline)' : 'var(--viz-grid)'" stroke-width="1" shape-rendering="crispEdges" />
          <text [attr.x]="M.left - 8" [attr.y]="t.y" text-anchor="end" dominant-baseline="middle"
            font-size="11" style="fill: var(--viz-text-secondary); font-variant-numeric: tabular-nums">{{ t.rotulo }}</text>
        }
        <!-- eixo X -->
        @for (t of ticksX(); track t.i) {
          <text [attr.x]="t.x" [attr.y]="altura() - 8" text-anchor="middle" font-size="11"
            style="fill: var(--viz-text-secondary); font-variant-numeric: tabular-nums">{{ t.rotulo }}</text>
        }
        <!-- linhas -->
        @for (s of geometria(); track s.id) {
          <path [attr.d]="s.d" fill="none" [attr.stroke]="s.cor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
          @if (labels().length <= 1) {
            @for (p of s.pontos; track $index) {
              <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4" [attr.fill]="s.cor" stroke="var(--viz-surface)" stroke-width="2" />
            }
          }
          <!-- ponto final com anel de superficie -->
          <circle [attr.cx]="s.fim.x" [attr.cy]="s.fim.y" r="4" [attr.fill]="s.cor" stroke="var(--viz-surface)" stroke-width="2" />
          @if (rotulosFinais()) {
            <text [attr.x]="s.fim.x + 10" [attr.y]="s.fim.y" dominant-baseline="middle" font-size="12" font-weight="600"
              style="fill: var(--viz-text-primary); font-variant-numeric: tabular-nums">{{ formatar()(s.ultimo) }}</text>
          }
        }
        <!-- crosshair -->
        @if (foco() !== null) {
          <line [attr.x1]="xDe(foco()!)" [attr.x2]="xDe(foco()!)" [attr.y1]="M.top" [attr.y2]="altura() - M.bottom"
            stroke="var(--viz-text-secondary)" stroke-width="1" shape-rendering="crispEdges" />
          @for (s of geometria(); track s.id) {
            <circle [attr.cx]="s.pontos[foco()!].x" [attr.cy]="s.pontos[foco()!].y" r="5" [attr.fill]="s.cor"
              stroke="var(--viz-surface)" stroke-width="2" />
          }
        }
      </svg>

      <!-- tooltip: valor em destaque, nome secundario, chave em linha -->
      @if (foco() !== null) {
        <div class="pointer-events-none absolute z-10 min-w-44 rounded-lg border border-white/10 bg-surface-raised px-3 py-2 text-sm shadow-xl shadow-black/40"
          [style.left.px]="tooltipX()" [style.top.px]="M.top">
          <p class="mb-1 text-xs" style="color: var(--viz-text-secondary)">{{ titulos()[foco()!] }}</p>
          @for (s of series(); track s.id) {
            <p class="flex items-center gap-2">
              <svg width="12" height="8" aria-hidden="true"><line x1="1" y1="4" x2="11" y2="4" [attr.stroke]="s.cor" stroke-width="2" stroke-linecap="round" /></svg>
              <strong class="tabular-nums" style="color: var(--viz-text-primary)">{{ formatar()(s.valores[foco()!]) }}</strong>
              <span style="color: var(--viz-text-secondary)">{{ s.nome }}</span>
            </p>
          }
          @for (e of extras(); track e.nome) {
            <p class="mt-1 flex items-center gap-2 border-t border-white/10 pt-1">
              <span class="w-3"></span>
              <strong class="tabular-nums" style="color: var(--viz-text-primary)">{{ formatar()(e.valores[foco()!]) }}</strong>
              <span style="color: var(--viz-text-secondary)">{{ e.nome }}</span>
            </p>
          }
        </div>
      }
    </div>
  `,
})
export class LineChartComponent {
  /** Rotulos curtos do eixo X (ex.: '01/12'). */
  readonly labels = input.required<string[]>();
  /** Titulos completos para o tooltip (ex.: 'seg, 01/12/2026'). Padrao: labels. */
  readonly titulosTooltip = input<string[] | null>(null);
  readonly series = input.required<LineSeries[]>();
  readonly extras = input<LinhaExtra[]>([]);
  readonly formatar = input<(v: number) => string>((v) => String(v));
  readonly formatarEixo = input<(v: number) => string>((v) => String(v));
  readonly alturaPlot = input(240);
  readonly descricao = input('Gráfico de linhas');

  protected readonly M = M;
  protected readonly largura = signal(320);
  protected readonly foco = signal<number | null>(null);

  protected readonly altura = computed(() => this.alturaPlot() + M.top + M.bottom);
  protected readonly titulos = computed(() => this.titulosTooltip() ?? this.labels());

  private readonly maxY = computed(() => escala(Math.max(0, ...this.series().flatMap((s) => s.valores))));
  private readonly passoX = computed(() => {
    const n = this.labels().length;
    const w = this.largura() - M.left - M.right;
    return n <= 1 ? 0 : w / (n - 1);
  });

  xDe(i: number): number {
    return this.labels().length <= 1 ? M.left + (this.largura() - M.left - M.right) / 2 : M.left + i * this.passoX();
  }

  private yDe(v: number): number {
    return M.top + this.alturaPlot() * (1 - v / this.maxY().max);
  }

  protected readonly ticksY = computed(() => {
    const { max, passo } = this.maxY();
    const ticks = [];
    for (let v = 0; v <= max + passo / 2; v += passo) ticks.push({ v, y: this.yDe(v), rotulo: this.formatarEixo()(v) });
    return ticks;
  });

  protected readonly ticksX = computed(() => {
    const n = this.labels().length;
    const cabem = Math.max(2, Math.floor((this.largura() - M.left - M.right) / 56));
    const salto = Math.max(1, Math.ceil(n / cabem));
    const ticks = this.labels()
      .map((rotulo, i) => ({ i, rotulo, x: this.xDe(i) }))
      .filter((t) => t.i % salto === 0);
    // inclui o ultimo dia se couber sem sobrepor o rotulo anterior
    const ult = ticks[ticks.length - 1];
    if (n > 0 && ult && ult.i !== n - 1 && this.xDe(n - 1) - ult.x >= 44) {
      ticks.push({ i: n - 1, rotulo: this.labels()[n - 1], x: this.xDe(n - 1) });
    }
    return ticks;
  });

  protected readonly geometria = computed(() =>
    this.series().map((s) => {
      const pontos = s.valores.map((v, i) => ({ x: this.xDe(i), y: this.yDe(v) }));
      const d = pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      const fim = pontos[pontos.length - 1] ?? { x: M.left, y: this.yDe(0) };
      return { id: s.id, cor: s.cor, d, pontos, fim, ultimo: s.valores[s.valores.length - 1] ?? 0 };
    }),
  );

  /** Rotulos de valor no fim das linhas so quando nao colidem (senao: legenda + tooltip). */
  protected readonly rotulosFinais = computed(() => {
    const ys = this.geometria().map((g) => g.fim.y).sort((a, b) => a - b);
    return ys.every((y, i) => i === 0 || y - ys[i - 1] >= 16);
  });

  protected readonly tooltipX = computed(() => {
    const i = this.foco();
    if (i === null) return 0;
    const x = this.xDe(i);
    return x > this.largura() / 2 ? x - 196 : x + 12;
  });

  protected readonly resumo = computed(() => {
    const partes = this.series().map((s) => {
      const total = s.valores.reduce((a, b) => a + b, 0);
      return `${s.nome}: total ${this.formatar()(total)}`;
    });
    return `${this.descricao()}. ${partes.join('; ')}. Use as setas para percorrer os dias.`;
  });

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const ro = new ResizeObserver((entries) => this.largura.set(Math.max(280, Math.floor(entries[0].contentRect.width))));
      ro.observe(el);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }

  mover(ev: PointerEvent): void {
    const n = this.labels().length;
    if (!n) return;
    const x = ev.clientX - (ev.currentTarget as Element).getBoundingClientRect().left;
    const i = n === 1 ? 0 : Math.round((x - M.left) / this.passoX());
    this.foco.set(Math.min(n - 1, Math.max(0, i)));
  }

  teclado(ev: KeyboardEvent): void {
    const n = this.labels().length;
    if (!n) return;
    const atual = this.foco() ?? n - 1;
    if (ev.key === 'ArrowRight') this.foco.set(Math.min(n - 1, this.foco() === null ? n - 1 : atual + 1));
    else if (ev.key === 'ArrowLeft') this.foco.set(Math.max(0, this.foco() === null ? n - 1 : atual - 1));
    else if (ev.key === 'Escape') this.foco.set(null);
    else return;
    ev.preventDefault();
  }
}
