import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { InsumoApi, LoteCompraApi } from '../../core/http/cadastros-api.service';
import { Insumo, LoteCompra, UNIDADE_SIGLA } from '../../core/models/cadastros.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  ButtonComponent,
  CardComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
} from '../../shared/components';
import { brl, brlUnitario, qtd } from '../../shared/utils/format';

/** yyyy-MM-ddTHH:mm no fuso local (para input datetime-local). */
function agoraLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

@Component({
  selector: 'app-lotes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Lotes de compra" subtitle="Entradas de estoque e custo dos insumos" icon="shopping_cart">
      @if (!formAberto()) {
        <app-button icon="add_shopping_cart" (click)="abrirForm()">Registrar compra</app-button>
      }
    </app-page-header>

    @if (formAberto()) {
      <app-card class="mb-6" title="Registrar compra" subtitle="A quantidade é somada ao estoque do insumo.">
        <form [formGroup]="form" (ngSubmit)="salvar()" class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
          <mat-form-field appearance="outline">
            <mat-label>Insumo</mat-label>
            <mat-select formControlName="insumoId">
              @for (i of insumos(); track i.id) {
                <mat-option [value]="i.id">{{ i.nome }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Quantidade comprada</mat-label>
            <input matInput type="number" min="0" step="any" formControlName="quantidadeComprada" />
            <span matTextSuffix>{{ siglaSelecionada() }}</span>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Custo unitário (R$ / {{ siglaSelecionada() || 'unid.' }})</mat-label>
            <input matInput type="number" min="0" step="any" formControlName="custoUnitario" />
            <mat-hint>Total: {{ brl(totalPrevisto()) }}</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Data da compra</mat-label>
            <input matInput type="datetime-local" formControlName="dataCompra" [max]="agora" />
          </mat-form-field>
          <div class="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
            <app-button variant="secondary" (click)="formAberto.set(false)">Cancelar</app-button>
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Registrar</app-button>
          </div>
        </form>
      </app-card>
    }

    <div class="mb-4 max-w-sm">
      <mat-form-field appearance="outline" class="w-full" subscriptSizing="dynamic">
        <mat-label>Filtrar por insumo</mat-label>
        <mat-select [value]="filtroInsumo()" (valueChange)="filtrar($event)">
          <mat-option [value]="null">Todos</mat-option>
          @for (i of insumos(); track i.id) {
            <mat-option [value]="i.id">{{ i.nome }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>

    <app-data-table
      [data]="lotes()"
      [columns]="colunas"
      [actions]="acoesTpl"
      [loading]="carregando()"
      emptyMessage="Nenhuma compra registrada."
    />

    <ng-template #acoesTpl let-l>
      <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir lote ' + l.id" matTooltip="Excluir lançamento" (click)="excluir(l)" />
    </ng-template>
  `,
})
export class LotesComponent implements OnInit {
  private readonly api = inject(LoteCompraApi);
  private readonly insumoApi = inject(InsumoApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Query param ?insumoId= (vindo da tela de insumos). */
  readonly insumoId = input<string>();

  protected readonly brl = brl;
  protected readonly agora = agoraLocal();

  protected readonly lotes = signal<LoteCompra[]>([]);
  protected readonly insumos = signal<Insumo[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly formAberto = signal(false);
  protected readonly filtroInsumo = signal<number | null>(null);

  protected readonly colunas: DataTableColumn<LoteCompra>[] = [
    { key: 'dataCompra', header: 'Data', cell: (l) => new Date(l.dataCompra).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) },
    { key: 'insumoNome', header: 'Insumo' },
    { key: 'quantidadeComprada', header: 'Quantidade', align: 'right', cell: (l) => qtd(l.quantidadeComprada, UNIDADE_SIGLA[l.unidadeMedida]) },
    { key: 'custoUnitario', header: 'Custo unitário', align: 'right', cell: (l) => brlUnitario(l.custoUnitario) },
    { key: 'custoTotal', header: 'Total', align: 'right', cell: (l) => brl(l.custoTotal) },
  ];

  protected readonly form = this.fb.group({
    insumoId: this.fb.control<number | null>(null, Validators.required),
    quantidadeComprada: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.001)]),
    custoUnitario: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    dataCompra: [agoraLocal(), Validators.required],
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly siglaSelecionada = computed(() => {
    const i = this.insumos().find((x) => x.id === this.valores().insumoId);
    return i ? UNIDADE_SIGLA[i.unidadeMedida] : '';
  });

  protected readonly totalPrevisto = computed(() => {
    const v = this.valores();
    return (v.quantidadeComprada ?? 0) * (v.custoUnitario ?? 0);
  });

  ngOnInit(): void {
    const id = Number(this.insumoId());
    this.filtroInsumo.set(Number.isFinite(id) && id > 0 ? id : null);
    this.insumoApi.listar().subscribe((l) => this.insumos.set(l));
    this.carregar();
  }

  filtrar(id: number | null): void {
    this.filtroInsumo.set(id);
    this.router.navigate([], { queryParams: { insumoId: id }, replaceUrl: true });
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.api.listar({ insumoId: this.filtroInsumo() }).subscribe({
      next: (l) => {
        this.lotes.set(l);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  abrirForm(): void {
    this.form.reset({ insumoId: this.filtroInsumo(), quantidadeComprada: null, custoUnitario: null, dataCompra: agoraLocal() });
    this.formAberto.set(true);
  }

  salvar(): void {
    if (this.form.invalid) return;
    this.salvando.set(true);
    const v = this.form.getRawValue();
    this.api
      .criar({ insumoId: v.insumoId!, quantidadeComprada: v.quantidadeComprada!, custoUnitario: v.custoUnitario!, dataCompra: v.dataCompra })
      .subscribe({
        next: (lote) => {
          this.toast.success(`Compra registrada: +${qtd(lote.quantidadeComprada, UNIDADE_SIGLA[lote.unidadeMedida])} de ${lote.insumoNome}.`);
          this.salvando.set(false);
          this.formAberto.set(false);
          this.carregar();
        },
        error: () => this.salvando.set(false),
      });
  }

  excluir(l: LoteCompra): void {
    this.confirm
      .ask({
        titulo: 'Excluir lançamento de compra',
        mensagem: `A quantidade (${qtd(l.quantidadeComprada, UNIDADE_SIGLA[l.unidadeMedida])}) será retirada do estoque de ${l.insumoNome}.`,
        textoConfirmar: 'Excluir',
        perigo: true,
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.excluir(l.id).subscribe(() => {
          this.lotes.update((x) => x.filter((y) => y.id !== l.id));
          this.toast.success('Lançamento excluído e estoque atualizado.');
        });
      });
  }
}
