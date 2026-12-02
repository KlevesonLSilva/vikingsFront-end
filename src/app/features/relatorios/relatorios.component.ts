import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { forkJoin } from 'rxjs';

import { InsumoApi } from '../../core/http/cadastros-api.service';
import { Periodo, RelatorioApi } from '../../core/http/relatorio-api.service';
import { Insumo, UNIDADE_SIGLA } from '../../core/models/cadastros.model';
import { METODO_LABEL, MetodoPagamento } from '../../core/models/conta.model';
import { Dre, Perda, PontoDiario, ProdutoVendido } from '../../core/models/relatorio.model';
import {
  BarItem,
  BarListComponent,
  ButtonComponent,
  CardComponent,
  DataTableColumn,
  DataTableComponent,
  LineSeries,
  LineChartComponent,
  PageHeaderComponent,
  Segmento,
  SegmentedBarComponent,
  StatCardComponent,
} from '../../shared/components';
import { brl, brlEixo, pct, qtd, variacao } from '../../shared/utils/format';

type Preset = 'hoje' | '7d' | '30d' | 'mes' | 'mes-anterior' | 'custom';

const COR_METODO: Record<MetodoPagamento, string> = {
  PIX: 'var(--viz-series-1)',
  CARTAO: 'var(--viz-series-2)',
  DINHEIRO: 'var(--viz-series-3)',
};

/** AAAA-MM-DD no fuso local. */
function iso(d: Date): string {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}
function deIso(s: string): Date {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
}
function somarDias(s: string, n: number): string {
  const d = deIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

@Component({
  selector: 'app-relatorios',
  standalone: true,
  imports: [
    FormsModule,
    MatIconModule,
    MatProgressBarModule,
    BarListComponent,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    LineChartComponent,
    PageHeaderComponent,
    SegmentedBarComponent,
    StatCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Relatórios" subtitle="DRE e indicadores gerenciais" icon="insights" />

    <!-- Filtros: uma linha, acima de tudo que escopam -->
    <div class="mb-6 flex flex-wrap items-center gap-2" role="group" aria-label="Período">
      @for (p of presets; track p.id) {
        <button type="button" class="flex items-center gap-1 rounded-full border px-4 py-1.5 text-sm transition-colors"
          [class]="preset() === p.id ? 'border-brand-400 bg-brand-400/15 font-semibold text-brand-300' : 'border-surface-border text-zinc-300 hover:bg-white/5'"
          [attr.aria-pressed]="preset() === p.id" (click)="aplicarPreset(p.id)">
          @if (preset() === p.id) { <mat-icon class="!h-4 !w-4 !text-[16px]">check</mat-icon> }
          {{ p.label }}
        </button>
      }
      <span class="mx-1 hidden h-6 w-px bg-surface-border sm:block" aria-hidden="true"></span>
      <label class="flex items-center gap-2 text-sm text-zinc-400">
        De <input type="date" class="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-zinc-100 focus:border-brand-400 focus:outline-none"
          [ngModel]="deCustom()" (ngModelChange)="deCustom.set($event)" [max]="ateCustom()" />
      </label>
      <label class="flex items-center gap-2 text-sm text-zinc-400">
        até <input type="date" class="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-zinc-100 focus:border-brand-400 focus:outline-none"
          [ngModel]="ateCustom()" (ngModelChange)="ateCustom.set($event)" [min]="deCustom()" [max]="hoje" />
      </label>
      <app-button variant="secondary" size="sm" icon="filter_alt" [disabled]="!customValido()" (click)="aplicarCustom()">Aplicar</app-button>
    </div>

    @if (carregando() && !dre()) {
      <mat-progress-bar mode="indeterminate" />
    }

    @if (dre(); as d) {
      <div class="transition-opacity" [class.opacity-60]="carregando()" [attr.aria-busy]="carregando()">
        <p class="mb-4 text-sm text-zinc-400">
          {{ rotuloPeriodo() }} · comparado a {{ rotuloAnterior() }}
        </p>

        <!-- Hero + KPIs -->
        <div class="mb-6 grid gap-4 lg:grid-cols-3">
          <section class="flex flex-col justify-center rounded-xl border border-surface-border bg-surface p-6" aria-label="Lucro bruto">
            <p class="text-sm text-zinc-400">Lucro bruto</p>
            <p class="text-5xl font-semibold tracking-tight text-zinc-50">{{ brl(d.lucroBruto) }}</p>
            <p class="mt-2 text-sm text-zinc-400">Margem bruta <strong class="text-zinc-100">{{ pct(d.margemBruta) }}</strong></p>
            @if (deltaLucro(); as dl) {
              <p class="mt-1 flex items-center gap-1 text-sm font-medium" [style.color]="dl.cor">
                <mat-icon class="!h-4 !w-4 !text-[16px]">{{ dl.icone }}</mat-icon>{{ dl.texto }}
                <span class="font-normal text-zinc-500">vs período anterior</span>
              </p>
            }
          </section>
          <div class="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            <app-stat-card label="Receita bruta" [value]="brl(d.receitaBruta)" icon="payments" [delta]="delta('receitaBruta')" />
            <app-stat-card label="Custo das vendas (CMV)" [value]="brl(d.cmv)" icon="inventory" [delta]="delta('cmv')" [subirEhBom]="false" />
            <app-stat-card label="Perdas e desperdícios" [value]="brl(d.perdas)" icon="broken_image" [delta]="delta('perdas')" [subirEhBom]="false" />
            <app-stat-card label="Ticket médio" [value]="brl(d.ticketMedio)" icon="receipt_long" [delta]="delta('ticketMedio')" />
          </div>
        </div>

        <!-- Grafico + DRE -->
        <div class="mb-6 grid gap-4 lg:grid-cols-3">
          <app-card class="lg:col-span-2" title="Receita × Custo por dia" subtitle="Custo = CMV + perdas. Passe o mouse ou use as setas para ver cada dia.">
            <div class="mb-2 flex justify-end">
              <div class="inline-flex rounded-lg border border-surface-border p-0.5 text-sm" role="tablist" aria-label="Visualização">
                <button type="button" role="tab" class="rounded-md px-3 py-1" [attr.aria-selected]="!verTabela()"
                  [class]="!verTabela() ? 'bg-white/10 text-zinc-50' : 'text-zinc-400'" (click)="verTabela.set(false)">Gráfico</button>
                <button type="button" role="tab" class="rounded-md px-3 py-1" [attr.aria-selected]="verTabela()"
                  [class]="verTabela() ? 'bg-white/10 text-zinc-50' : 'text-zinc-400'" (click)="verTabela.set(true)">Tabela</button>
              </div>
            </div>
            @if (!verTabela()) {
              <app-line-chart [labels]="eixoX()" [titulosTooltip]="titulosX()" [series]="seriesGrafico()" [extras]="extrasGrafico()"
                [formatar]="brl" [formatarEixo]="brlEixo" descricao="Receita e custo por dia" />
            } @else {
              <div class="max-h-80 overflow-y-auto">
                <table class="w-full text-sm">
                  <thead class="sticky top-0 bg-surface text-left text-zinc-400">
                    <tr><th class="py-2 font-medium">Dia</th><th class="text-right font-medium">Receita</th><th class="text-right font-medium">CMV</th>
                      <th class="text-right font-medium">Perdas</th><th class="text-right font-medium">Lucro</th><th class="text-right font-medium">Contas</th></tr>
                  </thead>
                  <tbody class="divide-y divide-white/5 tabular-nums text-zinc-200">
                    @for (p of serie(); track p.data) {
                      <tr><td class="py-1.5">{{ dataCurta(p.data) }}</td><td class="text-right">{{ brl(p.receita) }}</td><td class="text-right">{{ brl(p.custo) }}</td>
                        <td class="text-right">{{ brl(p.perdas) }}</td><td class="text-right">{{ brl(p.lucro) }}</td><td class="text-right">{{ p.contas }}</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </app-card>

          <app-card title="DRE do período" subtitle="Regime de competência (fechamento da conta)">
            <table class="w-full text-sm">
              <caption class="sr-only">Demonstração do resultado</caption>
              <tbody class="tabular-nums">
                <tr><th scope="row" class="py-1.5 text-left font-normal text-zinc-300">Receita bruta de vendas</th>
                  <td class="text-right text-zinc-50">{{ brl(d.receitaBruta) }}</td><td class="w-16 text-right text-zinc-500">100%</td></tr>
                <tr><th scope="row" class="py-1.5 text-left font-normal text-zinc-300">(−) Custo das mercadorias vendidas</th>
                  <td class="text-right text-zinc-50">−{{ brl(d.cmv) }}</td><td class="text-right text-zinc-500">{{ pctDe(d.cmv, d.receitaBruta) }}</td></tr>
                <tr><th scope="row" class="py-1.5 text-left font-normal text-zinc-300">(−) Perdas e desperdícios</th>
                  <td class="text-right text-zinc-50">−{{ brl(d.perdas) }}</td><td class="text-right text-zinc-500">{{ pctDe(d.perdas, d.receitaBruta) }}</td></tr>
                <tr class="border-t border-surface-border"><th scope="row" class="py-2 text-left font-semibold text-zinc-50">(=) Lucro bruto</th>
                  <td class="text-right font-semibold text-zinc-50">{{ brl(d.lucroBruto) }}</td><td class="text-right text-zinc-400">{{ pct(d.margemBruta) }}</td></tr>
              </tbody>
            </table>
            <dl class="mt-4 space-y-1.5 border-t border-surface-border pt-3 text-sm">
              <div class="flex justify-between"><dt class="text-zinc-400">Contas fechadas</dt><dd class="tabular-nums text-zinc-100">{{ d.quantidadeContas }}</dd></div>
              <div class="flex justify-between"><dt class="text-zinc-400">Itens vendidos</dt><dd class="tabular-nums text-zinc-100">{{ d.itensVendidos }}</dd></div>
              <div class="flex justify-between"><dt class="text-zinc-400">Itens perdidos</dt><dd class="tabular-nums text-zinc-100">{{ d.itensPerdidos }}</dd></div>
              <div class="flex justify-between"><dt class="text-zinc-400">Receita que deixou de entrar (perdas)</dt><dd class="tabular-nums text-zinc-100">{{ brl(d.receitaPerdida) }}</dd></div>
              <div class="flex justify-between"><dt class="text-zinc-400">Recebido no período (caixa)</dt><dd class="tabular-nums text-zinc-100">{{ brl(d.totalRecebido) }}</dd></div>
            </dl>
          </app-card>
        </div>

        <!-- Distribuicoes + operacao -->
        <div class="mb-6 grid gap-4 lg:grid-cols-3">
          <app-card title="Recebimentos por forma de pagamento" subtitle="Pela data do pagamento">
            <app-segmented-bar [segmentos]="segmentosRecebimento()" [formatar]="brl" descricao="Recebimentos por forma de pagamento" />
          </app-card>
          <app-card title="Receita por categoria">
            <app-bar-list [itens]="categorias()" [formatar]="brl" descricao="Receita por categoria" />
          </app-card>
          <app-card title="Agora" subtitle="Situação atual, independente do período">
            <dl class="space-y-2 text-sm">
              <div class="flex justify-between"><dt class="text-zinc-400">Contas abertas</dt>
                <dd class="tabular-nums text-zinc-100">{{ d.operacao.contasAbertas }} · {{ brl(d.operacao.totalEmConsumo) }}</dd></div>
              <div class="flex justify-between"><dt class="text-zinc-400">Aguardando pagamento</dt>
                <dd class="tabular-nums text-zinc-100">{{ d.operacao.contasAguardandoPagamento }} · {{ brl(d.operacao.totalAReceber) }}</dd></div>
            </dl>
            <h3 class="mb-2 mt-5 text-sm font-semibold text-zinc-50">Estoque baixo</h3>
            <ul class="space-y-1.5 text-sm">
              @for (i of estoqueBaixo(); track i.id) {
                <li class="flex items-center gap-2">
                  <mat-icon class="!h-5 !w-5 !text-[20px]" style="color: var(--viz-warning)" aria-hidden="true">warning</mat-icon>
                  <span class="flex-1 truncate text-zinc-200">{{ i.nome }}</span>
                  <span class="tabular-nums text-zinc-400">{{ qtd(i.quantidadeAtual, sigla(i)) }} / mín. {{ qtd(i.estoqueMinimo, sigla(i)) }}</span>
                  <span class="sr-only">Abaixo do mínimo</span>
                </li>
              } @empty {
                <li class="flex items-center gap-2 text-zinc-400">
                  <mat-icon class="!h-5 !w-5 !text-[20px]" style="color: var(--viz-good)" aria-hidden="true">check_circle</mat-icon>Nenhum insumo abaixo do mínimo
                </li>
              }
            </ul>
          </app-card>
        </div>

        <h2 class="mb-3 text-lg font-semibold text-zinc-50">Produtos vendidos</h2>
        <app-data-table class="mb-6" [data]="produtos()" [columns]="colunasProdutos" emptyMessage="Nenhuma venda no período." />

        <h2 class="mb-3 text-lg font-semibold text-zinc-50">Perdas registradas</h2>
        <app-data-table [data]="perdas()" [columns]="colunasPerdas()" emptyMessage="Nenhuma perda no período." />
      </div>
    }
  `,
})
export class RelatoriosComponent implements OnInit {
  private readonly api = inject(RelatorioApi);
  private readonly insumoApi = inject(InsumoApi);

  protected readonly brl = brl;
  protected readonly brlEixo = brlEixo;
  protected readonly pct = pct;
  protected readonly qtd = qtd;
  protected readonly hoje = iso(new Date());

  protected readonly presets: { id: Preset; label: string }[] = [
    { id: 'hoje', label: 'Hoje' },
    { id: '7d', label: '7 dias' },
    { id: '30d', label: '30 dias' },
    { id: 'mes', label: 'Este mês' },
    { id: 'mes-anterior', label: 'Mês passado' },
  ];

  protected readonly preset = signal<Preset>('mes');
  protected readonly periodo = signal<Periodo>(this.calcular('mes'));
  protected readonly deCustom = signal(this.periodo().de);
  protected readonly ateCustom = signal(this.periodo().ate);
  protected readonly carregando = signal(false);
  protected readonly verTabela = signal(false);

  protected readonly dre = signal<Dre | null>(null);
  protected readonly dreAnterior = signal<Dre | null>(null);
  protected readonly serie = signal<PontoDiario[]>([]);
  protected readonly produtos = signal<ProdutoVendido[]>([]);
  protected readonly perdas = signal<Perda[]>([]);
  private readonly insumos = signal<Insumo[]>([]);

  protected readonly customValido = computed(() => !!this.deCustom() && !!this.ateCustom() && this.deCustom() <= this.ateCustom());

  private readonly anterior = computed<Periodo>(() => {
    const { de, ate } = this.periodo();
    const dias = Math.round((deIso(ate).getTime() - deIso(de).getTime()) / 86400000) + 1;
    const fimAnt = somarDias(de, -1);
    return { de: somarDias(fimAnt, -(dias - 1)), ate: fimAnt };
  });

  protected readonly rotuloPeriodo = computed(() => this.rotulo(this.periodo()));
  protected readonly rotuloAnterior = computed(() => this.rotulo(this.anterior()));

  // ---- grafico
  protected readonly eixoX = computed(() => this.serie().map((p) => this.dataCurta(p.data)));
  protected readonly titulosX = computed(() =>
    this.serie().map((p) => deIso(p.data).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })),
  );
  protected readonly seriesGrafico = computed<LineSeries[]>(() => [
    { id: 'receita', nome: 'Receita', cor: 'var(--viz-series-1)', valores: this.serie().map((p) => p.receita) },
    { id: 'custo', nome: 'Custo (CMV + perdas)', cor: 'var(--viz-series-2)', valores: this.serie().map((p) => p.custo + p.perdas) },
  ]);
  protected readonly extrasGrafico = computed(() => [{ nome: 'Lucro', valores: this.serie().map((p) => p.lucro) }]);

  // ---- distribuicoes
  protected readonly segmentosRecebimento = computed<Segmento[]>(() =>
    (this.dre()?.recebimentos ?? []).map((r) => ({
      id: r.metodo,
      nome: METODO_LABEL[r.metodo],
      valor: r.valor,
      cor: COR_METODO[r.metodo],
      detalhe: `${r.quantidade} pagamento(s)`,
    })),
  );

  protected readonly categorias = computed<BarItem[]>(() => {
    const mapa = new Map<string, number>();
    for (const p of this.produtos()) mapa.set(p.categoria, (mapa.get(p.categoria) ?? 0) + p.receita);
    return [...mapa.entries()].map(([nome, valor]) => ({ id: nome, nome, valor }));
  });

  protected readonly estoqueBaixo = computed(() => this.insumos().filter((i) => i.abaixoDoMinimo));

  protected readonly deltaLucro = computed(() => {
    const d = this.delta('lucroBruto');
    if (d === null) return null;
    const neutro = Math.abs(d) < 0.05;
    return {
      icone: neutro ? 'trending_flat' : d > 0 ? 'trending_up' : 'trending_down',
      texto: `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
      cor: neutro ? 'var(--viz-text-secondary)' : d > 0 ? 'var(--viz-good)' : 'var(--viz-critical)',
    };
  });

  // ---- tabelas
  protected readonly colunasProdutos: DataTableColumn<ProdutoVendido>[] = [
    { key: 'nome', header: 'Produto' },
    { key: 'categoria', header: 'Categoria' },
    { key: 'quantidade', header: 'Qtd', align: 'right' },
    { key: 'receita', header: 'Receita', align: 'right', cell: (p) => brl(p.receita) },
    { key: 'custo', header: 'CMV', align: 'right', cell: (p) => brl(p.custo) },
    { key: 'lucro', header: 'Lucro', align: 'right', cell: (p) => brl(p.lucro) },
    { key: 'margem', header: 'Margem', align: 'right', cell: (p) => pct(p.margem) },
  ];

  protected readonly colunasPerdas = computed<DataTableColumn<Perda>[]>(() => [
    { key: 'dataRegistro', header: 'Quando', cell: (p) => new Date(p.dataRegistro).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    { key: 'produtoNome', header: 'Produto' },
    { key: 'quantidade', header: 'Qtd', align: 'right' },
    { key: 'custoTotal', header: 'Custo', align: 'right', cell: (p) => brl(p.custoTotal) },
    { key: 'motivo', header: 'Motivo' },
    { key: 'usuarioNome', header: 'Registrado por' },
  ]);

  ngOnInit(): void {
    this.carregar();
  }

  aplicarPreset(p: Preset): void {
    this.preset.set(p);
    this.periodo.set(this.calcular(p));
    this.deCustom.set(this.periodo().de);
    this.ateCustom.set(this.periodo().ate);
    this.carregar();
  }

  aplicarCustom(): void {
    if (!this.customValido()) return;
    this.preset.set('custom');
    this.periodo.set({ de: this.deCustom(), ate: this.ateCustom() });
    this.carregar();
  }

  protected delta(campo: 'receitaBruta' | 'cmv' | 'perdas' | 'ticketMedio' | 'lucroBruto'): number | null {
    const a = this.dre();
    const b = this.dreAnterior();
    return a && b ? variacao(a[campo], b[campo]) : null;
  }

  protected pctDe(parte: number, total: number): string {
    return total > 0 ? pct((parte / total) * 100) : '—';
  }

  protected dataCurta(isoData: string): string {
    const [, m, d] = isoData.split('-');
    return `${d}/${m}`;
  }

  protected sigla(i: Insumo): string {
    return UNIDADE_SIGLA[i.unidadeMedida];
  }

  private carregar(): void {
    const p = this.periodo();
    this.carregando.set(true);
    forkJoin({
      dre: this.api.dre(p),
      anterior: this.api.dre(this.anterior()),
      serie: this.api.serieDiaria(p),
      produtos: this.api.produtos(p),
      perdas: this.api.perdas(p),
      insumos: this.insumoApi.listar(),
    }).subscribe({
      next: (r) => {
        this.dre.set(r.dre);
        this.dreAnterior.set(r.anterior);
        this.serie.set(r.serie);
        this.produtos.set(r.produtos);
        this.perdas.set(r.perdas);
        this.insumos.set(r.insumos);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  private calcular(p: Preset): Periodo {
    const hoje = new Date();
    const h = iso(hoje);
    switch (p) {
      case 'hoje':
        return { de: h, ate: h };
      case '7d':
        return { de: somarDias(h, -6), ate: h };
      case '30d':
        return { de: somarDias(h, -29), ate: h };
      case 'mes-anterior': {
        const ini = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        const fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
        return { de: iso(ini), ate: iso(fim) };
      }
      default:
        return { de: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: h };
    }
  }

  private rotulo(p: Periodo): string {
    const f = (s: string) => deIso(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return p.de === p.ate ? f(p.de) : `${f(p.de)} a ${f(p.ate)}`;
  }
}
