import { ChangeDetectionStrategy, Component, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, distinctUntilChanged, skip } from 'rxjs';

import { ContaApi } from '../../core/http/conta-api.service';
import { ContaResumo, METODO_ICONE, METODO_LABEL, MetodoPagamento, StatusConta, TipoConta, tituloConta } from '../../core/models/conta.model';
import {
  BadgeComponent,
  ButtonComponent,
  DataTableColumn,
  DataTableComponent,
  FiltroPeriodoComponent,
  PageHeaderComponent,
  SearchInputComponent,
} from '../../shared/components';
import { brl } from '../../shared/utils/format';
import { EstadoPagina } from '../../shared/utils/paginacao';
import { PeriodoFiltro, calcularPeriodo } from '../../shared/utils/periodo';
import { ContaDetalheDialogComponent } from './conta-detalhe-dialog.component';

type FiltroTipo = 'TODAS' | TipoConta;
type FiltroStatus = 'TODAS' | Exclude<StatusConta, 'ABERTA'>;

/** Histórico de contas encerradas (pagas e aguardando pagamento), de membros e não membros. */
@Component({
  selector: 'app-contas-fechadas',
  standalone: true,
  imports: [
    MatIconModule,
    MatTooltipModule,
    BadgeComponent,
    ButtonComponent,
    DataTableComponent,
    FiltroPeriodoComponent,
    PageHeaderComponent,
    SearchInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Contas fechadas" subtitle="Histórico de contas de membros e não membros" icon="receipt_long" />

    <app-filtro-periodo class="mb-4" inicial="7d" [comTudo]="true" (mudou)="mudarPeriodo($event)" />

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <app-search-input class="w-full sm:max-w-xs" placeholder="Buscar por nome ou mesa" [(value)]="busca" />
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo de conta">
        @for (f of filtrosTipo; track f.id) {
          <button type="button" [attr.aria-pressed]="tipo() === f.id"
            class="rounded-full border px-4 py-2 text-sm font-medium transition-colors"
            [class]="tipo() === f.id ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
            (click)="tipo.set(f.id); pag.primeira()">
            {{ f.label }}
          </button>
        }
      </div>
      <span class="mx-1 hidden h-6 w-px bg-surface-border sm:block" aria-hidden="true"></span>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
        @for (f of filtrosStatus; track f.id) {
          <button type="button" [attr.aria-pressed]="status() === f.id"
            class="rounded-full border px-4 py-2 text-sm font-medium transition-colors"
            [class]="status() === f.id ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
            (click)="status.set(f.id); pag.primeira()">
            {{ f.label }}
          </button>
        }
      </div>
    </div>

    <app-data-table
      [data]="pag.itens()" [loading]="pag.carregando()" [total]="pag.total()" [pageIndex]="pag.pagina()" [pageSize]="pag.tamanho()" (paginar)="pag.mudar($event)"
      [columns]="colunas()" [actions]="acoesTpl" [clicavel]="true" (linha)="abrir($event)"
      emptyMessage="Nenhuma conta fechada com esses filtros."
    />

    <ng-template #contaTpl let-c>
      <span class="font-medium text-zinc-100">{{ titulo(c) }}</span>
    </ng-template>

    <ng-template #tipoTpl let-c>
      <app-badge [tone]="c.tipo === 'MEMBRO' ? 'info' : 'neutral'" [icon]="c.tipo === 'MEMBRO' ? 'badge' : 'table_restaurant'">
        {{ c.tipo === 'MEMBRO' ? 'Membro' : 'Não membro' }}
      </app-badge>
    </ng-template>

    <ng-template #statusTpl let-c>
      <app-badge [tone]="c.status === 'PAGA' ? 'success' : 'warning'" [icon]="c.status === 'PAGA' ? 'task_alt' : 'hourglass_top'">
        {{ c.status === 'PAGA' ? 'Paga' : 'Aguardando pagamento' }}
      </app-badge>
    </ng-template>

    <ng-template #pagamentoTpl let-c>
      @if (c.metodos.length) {
        <span class="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-300">
          @for (m of c.metodos; track m) {
            <span class="inline-flex items-center gap-1 whitespace-nowrap">
              <mat-icon class="!h-4 !w-4 !text-[16px] text-zinc-400" aria-hidden="true">{{ iconeDe(m) }}</mat-icon>{{ labelDe(m) }}
            </span>
          }
        </span>
      } @else {
        <span class="text-zinc-500">—</span>
      }
    </ng-template>

    <ng-template #acoesTpl let-c>
      <app-button variant="ghost" size="sm" icon="visibility" [ariaLabel]="'Ver conta ' + titulo(c)" matTooltip="Ver lançamentos e pagamentos"
        (click)="$event.stopPropagation(); abrir(c)" />
    </ng-template>
  `,
})
export class ContasFechadasComponent {
  private readonly api = inject(ContaApi);
  private readonly dialog = inject(MatDialog);

  protected readonly titulo = tituloConta;
  /** Os templates de coluna recebem a linha sem tipo; estas funções devolvem a tipagem da forma de pagamento. */
  protected readonly labelDe = (m: MetodoPagamento) => METODO_LABEL[m];
  protected readonly iconeDe = (m: MetodoPagamento) => METODO_ICONE[m];

  protected readonly busca = signal('');
  protected readonly tipo = signal<FiltroTipo>('TODAS');
  protected readonly status = signal<FiltroStatus>('TODAS');
  private readonly periodo = signal<PeriodoFiltro>(calcularPeriodo('7d'));

  protected readonly filtrosTipo: { id: FiltroTipo; label: string }[] = [
    { id: 'TODAS', label: 'Todas' },
    { id: 'MEMBRO', label: 'Membros' },
    { id: 'TEMPORARIA', label: 'Não membros' },
  ];
  protected readonly filtrosStatus: { id: FiltroStatus; label: string }[] = [
    { id: 'TODAS', label: 'Todas' },
    { id: 'PAGA', label: 'Pagas' },
    { id: 'FECHADA', label: 'Aguardando pagamento' },
  ];

  /** Tabela paginada no servidor; período, tipo, situação e busca também são filtrados lá. */
  protected readonly pag = new EstadoPagina<ContaResumo>((page, size) =>
    this.api.pagina({
      page,
      size,
      de: this.periodo().de,
      ate: this.periodo().ate,
      tipo: this.tipo() === 'TODAS' ? null : this.tipo(),
      status: this.status() === 'TODAS' ? null : this.status(),
      busca: this.busca().trim(),
    }),
  );

  private readonly contaTpl = viewChild.required<TemplateRef<{ $implicit: ContaResumo }>>('contaTpl');
  private readonly tipoTpl = viewChild.required<TemplateRef<{ $implicit: ContaResumo }>>('tipoTpl');
  private readonly statusTpl = viewChild.required<TemplateRef<{ $implicit: ContaResumo }>>('statusTpl');
  private readonly pagamentoTpl = viewChild.required<TemplateRef<{ $implicit: ContaResumo }>>('pagamentoTpl');

  protected readonly colunas = computed<DataTableColumn<ContaResumo>[]>(() => [
    { key: 'dataFechamento', header: 'Fechada em', cell: (c) => quando(c.dataFechamento) },
    { key: 'conta', header: 'Conta', template: this.contaTpl() },
    { key: 'tipo', header: 'Tipo', template: this.tipoTpl() },
    { key: 'quantidadeItens', header: 'Itens', align: 'right' },
    { key: 'totalVenda', header: 'Total', align: 'right', cell: (c) => brl(c.totalVenda) },
    { key: 'metodos', header: 'Pagamento', template: this.pagamentoTpl() },
    { key: 'status', header: 'Situação', template: this.statusTpl() },
  ]);

  constructor() {
    this.pag.carregar();
    toObservable(this.busca)
      .pipe(skip(1), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.pag.primeira());
  }

  mudarPeriodo(p: PeriodoFiltro): void {
    this.periodo.set(p);
    this.pag.primeira();
  }

  abrir(c: ContaResumo): void {
    this.dialog.open(ContaDetalheDialogComponent, { data: { id: c.id }, width: '640px', maxWidth: 'calc(100vw - 32px)' });
  }
}

function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
