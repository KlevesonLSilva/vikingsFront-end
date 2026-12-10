import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { EstoqueAlertaService } from '../../core/estoque/estoque-alerta.service';
import { LoteCompraApi, ResumoCompras } from '../../core/http/cadastros-api.service';
import { ItemApi } from '../../core/http/item-api.service';
import { LoteCompra } from '../../core/models/cadastros.model';
import { Item } from '../../core/models/item.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  ButtonComponent,
  CardComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  FiltroPeriodoComponent,
  PageHeaderComponent,
} from '../../shared/components';
import { MoedaInputDirective } from '../../shared/directives';
import { PeriodoFiltro, PresetPeriodo, calcularPeriodo, rotuloPeriodo } from '../../shared/utils/periodo';
import { brl, brlUnitario, normalizar, qtd } from '../../shared/utils/format';
import { EstadoPagina } from '../../shared/utils/paginacao';

/** yyyy-MM-ddTHH:mm no fuso local (para input datetime-local). */
function agoraLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Compras = entrada de estoque. Item digitado que nao existe e cadastrado automaticamente. */
@Component({
  selector: 'app-compras',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    FiltroPeriodoComponent,
    PageHeaderComponent,
    MoedaInputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Compras" subtitle="Entrada de mercadorias no estoque" icon="shopping_cart" />

    <app-card class="mb-6" title="Registrar compra"
      subtitle="Digite o item. Se ele ainda não existir no estoque, será cadastrado automaticamente.">
      <form [formGroup]="form" (ngSubmit)="salvar()">
        <div class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
          <!-- subscriptSizing dynamic: a dica da dose ocupa duas linhas e empurrava a data -->
          <mat-form-field appearance="outline" class="lg:col-span-2" subscriptSizing="dynamic">
            <mat-label>Item</mat-label>
            <input matInput formControlName="nome" [matAutocomplete]="autoItem" placeholder="Ex.: Jack Daniels 1L, Coca-Cola lata" autocomplete="off" />
            <mat-autocomplete #autoItem="matAutocomplete">
              @for (i of sugestoes(); track i.id) {
                <mat-option [value]="i.nome">
                  {{ i.nome }} <span class="text-xs text-zinc-500">· {{ qtd(i.quantidadeAtual, unidade(i)) }} em estoque</span>
                </mat-option>
              }
            </mat-autocomplete>
            @if (itemGarrafa(); as g) {
              <mat-hint>1 garrafa = {{ g.dosesPorGarrafa }} doses · em estoque: {{ qtd(g.quantidadeAtual, 'doses') }}</mat-hint>
            } @else if (itemDose()) {
              <mat-hint class="!text-red-300">Informe "doses por garrafa" no cadastro de {{ itemDose()!.nome }} para lançar a compra.</mat-hint>
            } @else if (itemExistente()) {
              <mat-hint>Em estoque: {{ qtd(itemExistente()!.quantidadeAtual, 'un') }} · preço {{ brl(itemExistente()!.precoVenda) }}</mat-hint>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ itemGarrafa() ? 'Garrafas compradas' : 'Quantidade comprada' }}</mat-label>
            <input matInput type="number" min="1" step="1" formControlName="quantidade" />
            <span matTextSuffix>{{ itemGarrafa() ? 'garrafas' : 'un' }}</span>
          </mat-form-field>
          <mat-form-field appearance="outline" floatLabel="always">
            <mat-label>{{ itemGarrafa() ? 'Preço da garrafa' : 'Custo por unidade' }}</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appMoeda placeholder="0,00" formControlName="custoUnitario" />
            <mat-hint>{{ dicaCusto() }}</mat-hint>
          </mat-form-field>
        </div>

        @if (itemNovo()) {
          <div class="mb-2 rounded-lg border border-brand-400/40 bg-brand-400/5 p-4">
            <p class="mb-3 flex items-center gap-2 text-sm font-medium text-brand-300">
              <mat-icon class="!h-5 !w-5 !text-[20px]">add_circle</mat-icon>
              Item novo: "{{ valores().nome?.trim() }}" será cadastrado no estoque (vendido por unidade).
            </p>
            <div class="grid gap-x-4 sm:grid-cols-3">
              <mat-form-field appearance="outline" floatLabel="always">
                <mat-label>Preço de venda</mat-label>
                <span matTextPrefix>R$&nbsp;</span>
                <input matInput appMoeda placeholder="0,00" formControlName="precoVenda" />
                <mat-hint>Obrigatório para vender no PDV</mat-hint>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Categoria</mat-label>
                <input matInput formControlName="categoria" [matAutocomplete]="autoCat" placeholder="Ex.: Garrafas" />
                <mat-autocomplete #autoCat="matAutocomplete">
                  @for (c of categorias(); track c) {
                    <mat-option [value]="c">{{ c }}</mat-option>
                  }
                </mat-autocomplete>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Estoque mínimo</mat-label>
                <input matInput type="number" min="0" step="1" formControlName="estoqueMinimo" placeholder="0" />
                <span matTextSuffix>un</span>
              </mat-form-field>
            </div>
          </div>
        }

        <div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <mat-form-field appearance="outline" class="sm:w-64" subscriptSizing="dynamic">
            <mat-label>Data da compra</mat-label>
            <input matInput type="datetime-local" formControlName="dataCompra" [max]="agora" />
          </mat-form-field>
          <app-button type="submit" icon="save" size="lg" [loading]="salvando()" [disabled]="!podeSalvar()">Registrar compra</app-button>
        </div>
      </form>
    </app-card>

    <h2 class="mb-3 text-lg font-semibold text-zinc-50">Histórico de compras</h2>
    @if (periodoInicial(); as inicial) {
      <app-filtro-periodo class="mb-3" [inicial]="inicial" [comTudo]="true" (mudou)="mudarPeriodo($event)" />
    }
    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <mat-form-field appearance="outline" class="w-full sm:w-72" subscriptSizing="dynamic">
        <mat-label>Filtrar por item</mat-label>
        <mat-select [value]="filtroInsumo()" (valueChange)="mudarItem($event)">
          <mat-option [value]="null">Todos os itens</mat-option>
          @for (i of itensDoHistorico(); track i.insumoId) {
            <mat-option [value]="i.insumoId">{{ i.nome }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <p class="text-sm text-zinc-400">
        {{ rotulo() }} · {{ resumo().quantidade }} compra(s) ·
        Total <strong class="tabular-nums text-zinc-100">{{ brl(resumo().total) }}</strong>
      </p>
    </div>

    <app-data-table [data]="pag.itens()" [loading]="pag.carregando()" [total]="pag.total()" [pageIndex]="pag.pagina()" [pageSize]="pag.tamanho()" (paginar)="pag.mudar($event)" [columns]="colunas" [actions]="acoesTpl"
      emptyMessage="Nenhuma compra neste período." />

    <ng-template #acoesTpl let-l>
      <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir compra de ' + l.insumoNome" matTooltip="Excluir lançamento" (click)="excluir(l)" />
    </ng-template>
  `,
})
export class ComprasComponent implements OnInit {
  private readonly itemApi = inject(ItemApi);
  private readonly loteApi = inject(LoteCompraApi);
  private readonly estoque = inject(EstoqueAlertaService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** ?itemId= vindo da tela de Estoque. */
  readonly itemId = input<string>();

  protected readonly brl = brl;
  protected readonly qtd = qtd;
  protected readonly agora = agoraLocal();
  /** Histórico paginado no servidor, já filtrado por período e item. */
  protected readonly pag = new EstadoPagina<LoteCompra>((page, size) => {
    const { de, ate } = this.periodo();
    return this.loteApi.pagina({ page, size, de, ate, insumoId: this.filtroInsumo() });
  });
  /** Totais do filtro e itens do período: vêm do servidor porque a tabela só tem uma página. */
  protected readonly resumo = signal<ResumoCompras>({ quantidade: 0, total: 0, itens: [] });
  protected readonly salvando = signal(false);
  protected readonly filtroInsumo = signal<number | null>(null);
  /** Definido no ngOnInit: "Tudo" quando vem da tela de Estoque (historico do item), senao 30 dias. */
  protected readonly periodoInicial = signal<PresetPeriodo | null>(null);
  protected readonly periodo = signal<PeriodoFiltro>(calcularPeriodo('30d'));
  protected readonly rotulo = computed(() => rotuloPeriodo(this.periodo()));

  /** Itens que aparecem no historico do periodo (inclui itens que viraram dose ou foram renomeados). */
  protected readonly itensDoHistorico = computed(() => this.resumo().itens);

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    quantidade: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    custoUnitario: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    dataCompra: [agoraLocal(), Validators.required],
    precoVenda: this.fb.control<number | null>(null, Validators.min(0)),
    categoria: ['', Validators.maxLength(60)],
    estoqueMinimo: this.fb.control<number | null>(null, Validators.min(0)),
  });

  protected readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /** Aceitam compra: por unidade, ou dose que informou quantas doses a garrafa rende. */
  protected readonly itensCompraveis = computed(() =>
    this.estoque.itens().filter((i) => i.tipo === 'UNIDADE' || !!i.dosesPorGarrafa),
  );
  protected readonly categorias = computed(() => [...new Set(this.estoque.itens().map((i) => i.categoria))].sort());

  /** Item com exatamente o nome digitado (sem diferenciar maiusculas/acentos). */
  private readonly itemDigitado = computed<Item | null>(() => {
    const t = normalizar((this.valores().nome ?? '').trim());
    return t ? (this.estoque.itens().find((i) => normalizar(i.nome) === t) ?? null) : null;
  });
  protected readonly itemExistente = computed(() => {
    const i = this.itemDigitado();
    return i && (i.tipo === 'UNIDADE' || i.dosesPorGarrafa) ? i : null;
  });
  /** Dose com garrafa: compra-se em garrafas e o backend converte para doses. */
  protected readonly itemGarrafa = computed(() => {
    const i = this.itemDigitado();
    return i?.tipo === 'DOSE' && i.dosesPorGarrafa ? i : null;
  });
  /** Dose sem "doses por garrafa": continua sem estoque, logo sem compra. */
  protected readonly itemDose = computed(() => {
    const i = this.itemDigitado();
    return i?.tipo === 'DOSE' && !i.dosesPorGarrafa ? i : null;
  });
  protected readonly itemNovo = computed(() => !!(this.valores().nome ?? '').trim() && !this.itemDigitado());

  protected readonly sugestoes = computed(() => {
    const t = normalizar(this.valores().nome ?? '');
    return this.itensCompraveis().filter((i) => normalizar(i.nome).includes(t)).slice(0, 8);
  });

  protected readonly totalPrevisto = computed(() => (this.valores().quantidade ?? 0) * (this.valores().custoUnitario ?? 0));

  /** Compra de dose: quanto cada dose vai custar (preço da garrafa dividido pelas doses). */
  private readonly custoPorDose = computed(() => {
    const g = this.itemGarrafa();
    const preco = this.valores().custoUnitario;
    return g?.dosesPorGarrafa && preco ? preco / g.dosesPorGarrafa : null;
  });

  protected readonly dicaCusto = computed(() => {
    const total = `Total: ${brl(this.totalPrevisto())}`;
    const porDose = this.custoPorDose();
    return porDose === null ? total : `${total} · ${brlUnitario(porDose)} por dose`;
  });

  /** Doses, quando o item é vendido em dose; senão unidades. */
  protected unidade(i: Item | null): string {
    return i?.dosesPorGarrafa ? 'doses' : 'un';
  }

  protected readonly podeSalvar = computed(() => {
    this.valores();
    if (this.form.invalid || this.salvando() || this.itemDose()) return false;
    const preco = this.valores().precoVenda;
    return !this.itemNovo() || (preco !== null && preco !== undefined && preco >= 0);
  });

  protected readonly colunas: DataTableColumn<LoteCompra>[] = [
    { key: 'dataCompra', header: 'Data', cell: (l) => new Date(l.dataCompra).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    { key: 'insumoNome', header: 'Item' },
    { key: 'quantidadeComprada', header: 'Quantidade', align: 'right', cell: (l) => qtd(l.quantidadeComprada, this.unidade(this.estoque.itens().find((i) => i.insumoId === l.insumoId) ?? null)) },
    { key: 'custoUnitario', header: 'Custo unitário', align: 'right', cell: (l) => brlUnitario(l.custoUnitario) },
    { key: 'custoTotal', header: 'Total', align: 'right', cell: (l) => brl(l.custoTotal) },
  ];

  ngOnInit(): void {
    this.estoque.carregar();
    const id = Number(this.itemId());
    if (Number.isFinite(id) && id > 0) {
      // vindo do Estoque: mostra todo o historico daquele item
      this.periodoInicial.set('tudo');
      this.periodo.set(calcularPeriodo('tudo'));
      this.itemApi.buscar(id).subscribe((i) => {
        if (i.tipo === 'UNIDADE') {
          this.form.controls.nome.setValue(i.nome);
          this.filtroInsumo.set(i.insumoId);
        }
        this.carregar();
      });
    } else {
      this.periodoInicial.set('30d');
      this.carregar();
    }
  }

  mudarPeriodo(p: PeriodoFiltro): void {
    this.periodo.set(p);
    this.carregar();
  }

  mudarItem(insumoId: number | null): void {
    this.filtroInsumo.set(insumoId);
    this.carregar();
  }

  /** Recarrega o resumo e volta para a primeira página (período, item ou dados mudaram). */
  carregar(): void {
    const { de, ate } = this.periodo();
    const id = this.filtroInsumo();
    this.loteApi.resumo({ de, ate, insumoId: id }).subscribe((r) => {
      // item selecionado sem compras no novo periodo: volta para "todos"
      if (id !== null && !r.itens.some((x) => x.insumoId === id)) {
        if (this.filtroInsumo() === id) this.mudarItem(null);
        return;
      }
      this.resumo.set(r);
    });
    this.pag.primeira();
  }

  salvar(): void {
    if (!this.podeSalvar()) return;
    const v = this.form.getRawValue();
    const existente = this.itemExistente();
    this.salvando.set(true);
    this.itemApi
      .comprar({
        itemId: existente?.id ?? null,
        nome: existente ? null : v.nome.trim(),
        precoVenda: existente ? null : v.precoVenda,
        categoria: existente ? null : v.categoria || null,
        estoqueMinimo: existente ? null : v.estoqueMinimo,
        quantidade: v.quantidade!,
        custoUnitario: v.custoUnitario!,
        dataCompra: v.dataCompra,
      })
      .subscribe({
        next: (r) => {
          if (r.itemCriado) this.toast.info(`${r.item.nome} foi cadastrado no estoque.`, 'Item novo');
          const un = this.unidade(r.item);
          this.toast.success(`Compra registrada: +${qtd(r.lote.quantidadeComprada, un)} de ${r.item.nome} (agora ${qtd(r.item.quantidadeAtual, un)}).`);
          this.salvando.set(false);
          this.form.reset({ nome: '', quantidade: null, custoUnitario: null, dataCompra: agoraLocal(), precoVenda: null, categoria: '', estoqueMinimo: null });
          this.estoque.carregar();
          this.carregar();
        },
        error: () => this.salvando.set(false),
      });
  }

  excluir(l: LoteCompra): void {
    this.confirm
      .ask({
        titulo: 'Excluir lançamento de compra',
        mensagem: `A quantidade (${qtd(l.quantidadeComprada, 'un')}) será retirada do estoque de ${l.insumoNome}.`,
        textoConfirmar: 'Excluir',
        perigo: true,
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.loteApi.excluir(l.id).subscribe(() => {
          this.toast.success('Lançamento excluído e estoque atualizado.');
          this.estoque.carregar();
          this.carregar();
        });
      });
  }

}
