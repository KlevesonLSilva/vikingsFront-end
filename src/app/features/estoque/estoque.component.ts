import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, TemplateRef, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, skip } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { EstoqueAlertaService } from '../../core/estoque/estoque-alerta.service';
import { ItemApi } from '../../core/http/item-api.service';
import { Insumo } from '../../core/models/cadastros.model';
import { Item } from '../../core/models/item.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  BadgeComponent,
  ButtonComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
  SearchInputComponent,
  StatCardComponent,
} from '../../shared/components';
import { brl, brlUnitario, qtd } from '../../shared/utils/format';
import { EstadoPagina } from '../../shared/utils/paginacao';
import { AjusteEstoqueDialogComponent } from './ajuste-estoque-dialog.component';
import { ItemFormComponent } from './item-form.component';

type Filtro = 'todos' | 'unidade' | 'dose' | 'baixo' | 'zerado';
type Situacao = 'zerado' | 'baixo' | 'ok' | 'livre';

/** Dose que informou doses por garrafa: conta estoque em doses (mas a venda nunca trava). */
function temEstoque(i: Item): boolean {
  return i.tipo === 'UNIDADE' || !!i.dosesPorGarrafa;
}

function situacao(i: Item): Situacao {
  if (!temEstoque(i)) return 'livre';
  if ((i.quantidadeAtual ?? 0) <= 0) return 'zerado';
  return i.abaixoDoMinimo ? 'baixo' : 'ok';
}

/**
 * Estoque = cadastro unico do que se vende.
 * Todos os perfis consultam; ADMIN/GERENTE cadastram, editam, excluem, compram e ajustam.
 */
@Component({
  selector: 'app-estoque',
  standalone: true,
  imports: [
    MatIconModule,
    MatTooltipModule,
    BadgeComponent,
    ButtonComponent,
    DataTableComponent,
    ItemFormComponent,
    PageHeaderComponent,
    SearchInputComponent,
    StatCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Estoque" [subtitle]="gestor() ? 'Tudo o que é vendido: preços, quantidades e doses' : 'Itens à venda e quantidades atuais'" icon="warehouse">
      <app-button variant="secondary" icon="refresh" ariaLabel="Atualizar" (click)="recarregar()" />
      @if (gestor()) {
        <app-button variant="secondary" icon="add_shopping_cart" (click)="irParaCompras()">Registrar compra</app-button>
        @if (!formAberto()) {
          <app-button icon="add" (click)="abrirForm()">Novo item</app-button>
        }
      }
    </app-page-header>

    @if (formAberto()) {
      <!-- scroll-mt-20 compensa o cabecalho fixo ao rolar ate o formulario -->
      <div #formBox class="mb-6 scroll-mt-20">
        <!-- a chave muda a cada abertura: recria o formulario para carregar o item escolhido -->
        @for (chave of [abertura()]; track chave) {
          <app-item-form [item]="editando()" [categorias]="categorias()" (salvo)="aoSalvar()" (cancelar)="fecharForm()" />
        }
      </div>
    }

    <div class="mb-6 grid gap-4 sm:grid-cols-2" [class]="gestor() ? 'lg:grid-cols-4' : 'lg:grid-cols-3'">
      <app-stat-card label="Itens à venda" [value]="estoque.itens().length" icon="inventory_2" [hint]="contagem().doses + ' por dose (venda livre)'" />
      <app-stat-card label="Abaixo do mínimo" [value]="contagem().baixo" icon="warning" [hint]="contagem().baixo ? 'Repor em breve' : 'Tudo em ordem'" />
      <app-stat-card label="Zerados" [value]="contagem().zerado" icon="block" [hint]="contagem().zerado ? 'Vendas bloqueadas' : 'Nenhum zerado'" />
      @if (gestor()) {
        <app-stat-card label="Valor em estoque" [value]="brl(valorTotal())" icon="savings" hint="Pelo custo da última compra" />
      }
    </div>

    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <app-search-input class="w-full sm:max-w-xs" placeholder="Buscar item ou categoria" [(value)]="busca" />
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar">
        @for (f of filtros(); track f.id) {
          <button type="button" class="flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors"
            [class]="filtroAtual() === f.id ? 'border-brand-400 bg-brand-400/15 font-semibold text-brand-300' : 'border-surface-border text-zinc-300 hover:bg-white/5'"
            [attr.aria-pressed]="filtroAtual() === f.id" (click)="mudarFiltro(f.id)">
            {{ f.label }} <span class="rounded-full bg-white/10 px-1.5 text-xs">{{ f.qtd }}</span>
          </button>
        }
      </div>
    </div>

    <app-data-table [data]="pag.itens()" [loading]="pag.carregando()" [total]="pag.total()" [pageIndex]="pag.pagina()" [pageSize]="pag.tamanho()" (paginar)="pag.mudar($event)" [columns]="colunas()" [actions]="gestor() ? acoesTpl : undefined"
      [emptyMessage]="estoque.itens().length ? 'Nenhum item neste filtro.' : 'Nenhum item cadastrado ainda: use Novo item ou registre uma compra.'" />

    <ng-template #nomeTpl let-i>
      <span class="block font-medium text-zinc-50">{{ i.nome }}</span>
      <span class="block text-xs text-zinc-500">{{ i.categoria }}</span>
    </ng-template>

    <ng-template #qtdTpl let-i>
      @if (temEstoqueDe(i)) {
        <span class="font-semibold tabular-nums" [class]="situacaoDe(i) === 'zerado' ? 'text-red-300' : situacaoDe(i) === 'baixo' ? 'text-brand-300' : 'text-zinc-50'">
          {{ qtd(i.quantidadeAtual, unidadeDe(i)) }}
        </span>
      } @else {
        <span class="text-zinc-500">—</span>
      }
    </ng-template>

    <ng-template #situacaoTpl let-i>
      @switch (situacaoDe(i)) {
        @case ('livre') { <app-badge tone="info" icon="local_bar">Dose · venda livre</app-badge> }
        @case ('zerado') {
          @if (i.dosesPorGarrafa) {
            <app-badge tone="warning" icon="local_bar">Sem doses · repor</app-badge>
          } @else {
            <app-badge tone="danger" icon="block">Zerado</app-badge>
          }
        }
        @case ('baixo') { <app-badge tone="warning" icon="warning">Abaixo do mínimo</app-badge> }
        @default { <app-badge tone="success" icon="check_circle">Em estoque</app-badge> }
      }
    </ng-template>

    <ng-template #acoesTpl let-i>
      @if (temEstoqueDe(i)) {
        <app-button variant="ghost" size="sm" icon="add_shopping_cart" [ariaLabel]="'Comprar ' + i.nome" matTooltip="Registrar compra" (click)="irParaCompras(i)" />
        <app-button variant="ghost" size="sm" icon="tune" [ariaLabel]="'Ajustar estoque de ' + i.nome" matTooltip="Ajuste manual" (click)="ajustar(i)" />
      }
      <app-button variant="ghost" size="sm" icon="edit" [ariaLabel]="'Editar ' + i.nome" matTooltip="Editar" (click)="abrirForm(i)" />
      <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir ' + i.nome" matTooltip="Excluir" (click)="excluir(i)" />
    </ng-template>
  `,
})
export class EstoqueComponent implements OnInit {
  protected readonly estoque = inject(EstoqueAlertaService);
  private readonly api = inject(ItemApi);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly injector = inject(Injector);

  /** ?filtro=baixo (vindo do alerta no topo da tela). */
  readonly filtro = input<string>();

  protected readonly brl = brl;
  protected readonly qtd = qtd;
  protected readonly situacaoDe = situacao;
  protected readonly temEstoqueDe = temEstoque;
  protected unidadeDe(i: Item): string { return i.dosesPorGarrafa ? 'doses' : 'un'; }
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));
  protected readonly busca = signal('');
  protected readonly filtroAtual = signal<Filtro>('todos');
  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Item | null>(null);
  /** Identifica cada abertura do formulario (ver template). */
  protected readonly abertura = signal(0);

  protected readonly categorias = computed(() =>
    [...new Set(this.estoque.itens().map((i) => i.categoria))].sort((a, b) => a.localeCompare(b)),
  );

  protected readonly contagem = computed(() => {
    const l = this.estoque.itens();
    return {
      doses: l.filter((i) => i.tipo === 'DOSE').length,
      unidades: l.filter((i) => i.tipo === 'UNIDADE').length,
      baixo: l.filter((i) => situacao(i) === 'baixo' || situacao(i) === 'zerado').length,
      zerado: l.filter((i) => situacao(i) === 'zerado').length,
    };
  });

  protected readonly filtros = computed(() => [
    { id: 'todos' as Filtro, label: 'Todos', qtd: this.estoque.itens().length },
    { id: 'unidade' as Filtro, label: 'Por unidade', qtd: this.contagem().unidades },
    { id: 'dose' as Filtro, label: 'Por dose', qtd: this.contagem().doses },
    { id: 'baixo' as Filtro, label: 'Abaixo do mínimo', qtd: this.contagem().baixo },
    { id: 'zerado' as Filtro, label: 'Zerados', qtd: this.contagem().zerado },
  ]);

  protected readonly valorTotal = computed(() =>
    this.estoque
      .itens()
      .filter(temEstoque)
      .reduce((s, i) => s + Math.max(0, i.quantidadeAtual ?? 0) * (i.custoUnitario ?? 0), 0),
  );

  /**
   * Tabela paginada no servidor, que aplica a busca, o filtro e a ordem (zerados, abaixo do mínimo,
   * demais com estoque, venda livre; por nome em cada grupo). Cards e contadores dos filtros
   * continuam vindo da lista global do EstoqueAlertaService.
   */
  protected readonly pag = new EstadoPagina<Item>((page, size) =>
    this.api.pagina({ page, size, busca: this.busca().trim(), filtro: this.filtroAtual() }),
  );

  private readonly formBox = viewChild<ElementRef<HTMLElement>>('formBox');
  private readonly nomeTpl = viewChild.required<TemplateRef<{ $implicit: Item }>>('nomeTpl');
  private readonly qtdTpl = viewChild.required<TemplateRef<{ $implicit: Item }>>('qtdTpl');
  private readonly situacaoTpl = viewChild.required<TemplateRef<{ $implicit: Item }>>('situacaoTpl');

  protected readonly colunas = computed<DataTableColumn<Item>[]>(() => {
    const cols: DataTableColumn<Item>[] = [
      { key: 'nome', header: 'Item', template: this.nomeTpl() },
      { key: 'precoVenda', header: 'Preço', align: 'right', cell: (i) => brl(i.precoVenda) },
      { key: 'quantidadeAtual', header: 'Estoque', align: 'right', template: this.qtdTpl() },
      { key: 'estoqueMinimo', header: 'Mínimo', align: 'right', cell: (i) => (temEstoque(i) && (i.estoqueMinimo ?? 0) > 0 ? qtd(i.estoqueMinimo, this.unidadeDe(i)) : '—') },
      { key: 'situacao', header: 'Situação', template: this.situacaoTpl() },
    ];
    if (this.gestor()) {
      cols.push(
        {
          key: 'custoUnitario',
          header: 'Custo',
          align: 'right',
          cell: (i) => (i.custoUnitario === null ? (temEstoque(i) ? 'Sem compras' : '—') : `${brlUnitario(i.custoUnitario)}/${i.tipo === 'DOSE' ? 'dose' : 'un'}`),
        },
        {
          key: 'valor',
          header: 'Valor em estoque',
          align: 'right',
          cell: (i) => (!temEstoque(i) || i.custoUnitario === null ? '—' : brl(Math.max(0, i.quantidadeAtual ?? 0) * i.custoUnitario)),
        },
      );
    }
    return cols;
  });

  constructor() {
    // busca no servidor: espera parar de digitar e volta para a primeira página
    toObservable(this.busca)
      .pipe(skip(1), debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => this.pag.primeira());
  }

  ngOnInit(): void {
    const f = this.filtro();
    if (f === 'baixo' || f === 'zerado') this.filtroAtual.set(f);
    this.recarregar();
  }

  /** Atualiza a lista global (cards, contadores, alerta do topo) e a página exibida. */
  protected recarregar(): void {
    this.estoque.carregar();
    this.pag.carregar();
  }

  protected mudarFiltro(f: Filtro): void {
    this.filtroAtual.set(f);
    this.pag.primeira();
  }

  // ---- cadastro (gestores)

  abrirForm(i?: Item): void {
    this.editando.set(i ?? null);
    this.formAberto.set(true);
    this.abertura.update((n) => n + 1);
    // o formulario fica no topo da pagina: sem isto, editar uma linha rolada parece nao fazer nada
    afterNextRender(() => this.mostrarForm(), { injector: this.injector });
  }

  /** Rola ate o formulario recem-aberto e foca o primeiro campo. */
  private mostrarForm(): void {
    const el = this.formBox()?.nativeElement;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.querySelector('input')?.focus({ preventScroll: true });
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  aoSalvar(): void {
    this.fecharForm();
    this.recarregar();
  }

  excluir(i: Item): void {
    this.confirm
      .ask({
        titulo: 'Excluir item',
        mensagem:
          temEstoque(i)
            ? `Excluir ${i.nome}? O estoque e o histórico de compras deste item também serão removidos.`
            : `Excluir ${i.nome}?`,
        textoConfirmar: 'Excluir',
        perigo: true,
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.excluir(i.id).subscribe(() => {
          this.toast.success(`${i.nome} excluído.`);
          this.recarregar();
        });
      });
  }

  // ---- movimentacao (gestores)

  irParaCompras(i?: Item): void {
    this.router.navigate(['/compras'], { queryParams: i ? { itemId: i.id } : {} });
  }

  ajustar(i: Item): void {
    if (i.insumoId === null) return;
    const insumo: Insumo = {
      id: i.insumoId,
      nome: i.nome,
      unidadeMedida: 'UN',
      quantidadeAtual: i.quantidadeAtual ?? 0,
      estoqueMinimo: i.estoqueMinimo ?? 0,
      abaixoDoMinimo: i.abaixoDoMinimo,
      custoUnitarioAtual: i.custoUnitario,
      produtosQueUsam: [i.nome],
    };
    this.dialog
      .open<AjusteEstoqueDialogComponent, Insumo, Insumo>(AjusteEstoqueDialogComponent, { data: insumo, width: '440px', maxWidth: 'calc(100vw - 32px)' })
      .afterClosed()
      .subscribe((r) => {
        if (!r) return;
        this.toast.success(`Estoque de ${i.nome} ajustado.`);
        this.recarregar();
      });
  }
}
