import { ChangeDetectionStrategy, Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';

import { InsumoApi, ProdutoApi } from '../../core/http/cadastros-api.service';
import { Insumo, Produto } from '../../core/models/cadastros.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  BadgeComponent,
  ButtonComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
  SearchInputComponent,
} from '../../shared/components';
import { brl, normalizar, pct } from '../../shared/utils/format';
import { ProdutoFormComponent } from './produto-form.component';

@Component({
  selector: 'app-produtos',
  standalone: true,
  imports: [
    MatTooltipModule,
    BadgeComponent,
    ButtonComponent,
    DataTableComponent,
    PageHeaderComponent,
    ProdutoFormComponent,
    SearchInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Produtos" subtitle="Cardápio, preços e fichas técnicas" icon="local_bar">
      @if (!formAberto()) {
        <app-button icon="add" (click)="abrirForm()">Novo produto</app-button>
      }
    </app-page-header>

    @if (formAberto()) {
      <app-produto-form
        class="mb-6"
        [produto]="editando()"
        [insumos]="insumos()"
        [categorias]="categorias()"
        (salvo)="aoSalvar($event)"
        (cancelar)="fecharForm()"
      />
    }

    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <app-search-input class="w-full sm:max-w-sm" placeholder="Buscar produto ou categoria" [(value)]="busca" />
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
        @for (c of categorias(); track c) {
          <button
            type="button"
            class="rounded-full border px-3 py-1 text-sm transition-colors"
            [class]="categoria() === c ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
            [attr.aria-pressed]="categoria() === c"
            (click)="categoria.set(categoria() === c ? null : c)"
          >
            {{ c }}
          </button>
        }
      </div>
    </div>

    <app-data-table
      [data]="filtrados()"
      [columns]="colunas()"
      [actions]="acoesTpl"
      [loading]="carregando()"
      emptyMessage="Nenhum produto encontrado."
    />

    <ng-template #fichaTpl let-p>
      @if (p.fichaTecnica.length) {
        <span class="text-zinc-300" [matTooltip]="resumoFicha(p)">{{ p.fichaTecnica.length }} insumo(s)</span>
      } @else {
        <app-badge tone="neutral">Sem ficha</app-badge>
      }
    </ng-template>

    <ng-template #margemTpl let-p>
      <span class="inline-flex items-center gap-2">
        <span [class]="corMargem(p.margemPercentual)">{{ pct(p.margemPercentual) }}</span>
        @if (p.custoIncompleto && p.fichaTecnica.length) {
          <app-badge tone="warning" icon="info" matTooltip="Algum insumo ainda não tem compra registrada">Parcial</app-badge>
        }
      </span>
    </ng-template>

    <ng-template #acoesTpl let-p>
      <app-button variant="ghost" size="sm" icon="edit" [ariaLabel]="'Editar ' + p.nome" matTooltip="Editar" (click)="abrirForm(p)" />
      <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir ' + p.nome" matTooltip="Excluir" (click)="excluir(p)" />
    </ng-template>
  `,
})
export class ProdutosComponent implements OnInit {
  private readonly api = inject(ProdutoApi);
  private readonly insumoApi = inject(InsumoApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly pct = pct;

  protected readonly produtos = signal<Produto[]>([]);
  protected readonly insumos = signal<Insumo[]>([]);
  protected readonly carregando = signal(false);
  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Produto | null>(null);
  protected readonly busca = signal('');
  protected readonly categoria = signal<string | null>(null);

  protected readonly categorias = computed(() =>
    [...new Set(this.produtos().map((p) => p.categoria))].sort((a, b) => a.localeCompare(b)),
  );

  protected readonly filtrados = computed(() => {
    const t = normalizar(this.busca().trim());
    const cat = this.categoria();
    return this.produtos().filter(
      (p) =>
        (!cat || p.categoria === cat) &&
        (!t || normalizar(p.nome).includes(t) || normalizar(p.categoria).includes(t)),
    );
  });

  private readonly fichaTpl = viewChild.required<TemplateRef<{ $implicit: Produto }>>('fichaTpl');
  private readonly margemTpl = viewChild.required<TemplateRef<{ $implicit: Produto }>>('margemTpl');

  protected readonly colunas = computed<DataTableColumn<Produto>[]>(() => [
    { key: 'nome', header: 'Produto' },
    { key: 'categoria', header: 'Categoria' },
    { key: 'fichaTecnica', header: 'Ficha técnica', template: this.fichaTpl() },
    { key: 'precoVendaAtual', header: 'Preço', align: 'right', cell: (p) => brl(p.precoVendaAtual) },
    { key: 'custoEstimado', header: 'Custo', align: 'right', cell: (p) => brl(p.custoEstimado) },
    { key: 'margemPercentual', header: 'Margem', align: 'right', template: this.margemTpl() },
  ]);

  ngOnInit(): void {
    this.carregando.set(true);
    forkJoin({ produtos: this.api.listar(), insumos: this.insumoApi.listar() }).subscribe({
      next: ({ produtos, insumos }) => {
        this.produtos.set(produtos);
        this.insumos.set(insumos);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  abrirForm(p?: Produto): void {
    // recria o formulario ao trocar de produto
    this.formAberto.set(false);
    queueMicrotask(() => {
      this.editando.set(p ?? null);
      this.formAberto.set(true);
    });
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  aoSalvar(p: Produto): void {
    const novo = !this.produtos().some((x) => x.id === p.id);
    this.produtos.update((l) =>
      (novo ? [...l, p] : l.map((x) => (x.id === p.id ? p : x))).sort(
        (a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome),
      ),
    );
    this.fecharForm();
  }

  excluir(p: Produto): void {
    this.confirm
      .ask({ titulo: 'Excluir produto', mensagem: `Excluir ${p.nome} e sua ficha técnica?`, textoConfirmar: 'Excluir', perigo: true })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.excluir(p.id).subscribe(() => {
          this.produtos.update((l) => l.filter((x) => x.id !== p.id));
          this.toast.success('Produto excluído.');
        });
      });
  }

  protected resumoFicha(p: Produto): string {
    return p.fichaTecnica.map((f) => `${f.insumoNome}: ${f.quantidadeUsada} ${f.unidadeMedida.toLowerCase()}`).join(' · ');
  }

  protected corMargem(m: number | null): string {
    if (m === null) return 'text-zinc-400';
    return m < 30 ? 'font-semibold text-red-300' : m < 60 ? 'text-brand-300' : 'text-emerald-300';
  }
}
