import { ChangeDetectionStrategy, Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { InsumoApi } from '../../core/http/cadastros-api.service';
import { Insumo, InsumoRequest, UNIDADE_LABEL, UNIDADE_SIGLA, UnidadeMedida } from '../../core/models/cadastros.model';
import { toSignal } from '@angular/core/rxjs-interop';
import { ToastService } from '../../core/toast/toast.service';
import {
  BadgeComponent,
  ButtonComponent,
  CardComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
  SearchInputComponent,
  StatCardComponent,
} from '../../shared/components';
import { brlUnitario, normalizar, qtd } from '../../shared/utils/format';
import { AjusteEstoqueDialogComponent } from './ajuste-estoque-dialog.component';

@Component({
  selector: 'app-insumos',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    BadgeComponent,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    PageHeaderComponent,
    SearchInputComponent,
    StatCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Insumos" subtitle="Itens de estoque usados nas fichas técnicas" icon="inventory_2">
      @if (!formAberto()) {
        <app-button icon="add" (click)="abrirForm()">Novo insumo</app-button>
      }
    </app-page-header>

    <div class="mb-6 grid gap-4 sm:grid-cols-2">
      <app-stat-card label="Insumos cadastrados" [value]="insumos().length" icon="inventory_2" />
      <app-stat-card label="Abaixo do mínimo" [value]="baixos()" icon="warning" [hint]="baixos() ? 'Repor estoque' : 'Tudo em ordem'" />
    </div>

    @if (formAberto()) {
      <app-card class="mb-6" [title]="editando() ? 'Editar insumo' : 'Novo insumo'"
        subtitle="O estoque é alimentado pelos lotes de compra.">
        <form [formGroup]="form" (ngSubmit)="salvar()" class="grid gap-x-4 sm:grid-cols-3">
          <mat-form-field appearance="outline">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" placeholder="Ex.: Gin London Dry" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Unidade de medida</mat-label>
            <mat-select formControlName="unidadeMedida" placeholder="Selecione">
              @for (u of unidades; track u) {
                <mat-option [value]="u">{{ unidadeLabel[u] }}</mat-option>
              }
            </mat-select>
            @if (form.controls.unidadeMedida.hasError('required')) {
              <mat-error>Escolha a unidade (ex.: lata/garrafa = Unidade)</mat-error>
            } @else {
              <mat-hint>Lata, garrafa, limão = Unidade · Destilados = ml</mat-hint>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Estoque mínimo</mat-label>
            <input matInput type="number" min="0" step="any" formControlName="estoqueMinimo" placeholder="0" />
            <span matTextSuffix>{{ siglaForm() }}</span>
            <mat-hint>Gera alerta de estoque baixo</mat-hint>
          </mat-form-field>
          <div class="flex justify-end gap-2 sm:col-span-3">
            <app-button variant="secondary" (click)="fecharForm()">Cancelar</app-button>
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
          </div>
        </form>
      </app-card>
    }

    <app-search-input class="mb-4 max-w-sm" placeholder="Buscar insumo" [(value)]="busca" />

    <app-data-table
      [data]="filtrados()"
      [columns]="colunas()"
      [actions]="acoesTpl"
      [loading]="carregando()"
      emptyMessage="Nenhum insumo cadastrado."
    />

    <ng-template #estoqueTpl let-i>
      <span class="inline-flex items-center gap-2">
        <span [class]="i.abaixoDoMinimo ? 'font-semibold text-brand-300' : ''">{{ qtd(i.quantidadeAtual, sigla(i)) }}</span>
        @if (i.abaixoDoMinimo) {
          <app-badge tone="warning" icon="warning">Baixo</app-badge>
        }
      </span>
    </ng-template>

    <ng-template #acoesTpl let-i>
      <app-button variant="ghost" size="sm" icon="shopping_cart" [ariaLabel]="'Compras de ' + i.nome" matTooltip="Lotes de compra" (click)="verLotes(i)" />
      <app-button variant="ghost" size="sm" icon="tune" [ariaLabel]="'Ajustar estoque de ' + i.nome" matTooltip="Ajuste manual" (click)="ajustar(i)" />
      <app-button variant="ghost" size="sm" icon="edit" [ariaLabel]="'Editar ' + i.nome" matTooltip="Editar" (click)="abrirForm(i)" />
      <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir ' + i.nome" matTooltip="Excluir" (click)="excluir(i)" />
    </ng-template>
  `,
})
export class InsumosComponent implements OnInit {
  private readonly api = inject(InsumoApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly qtd = qtd;
  protected readonly unidades: UnidadeMedida[] = ['ML', 'UN', 'KG'];
  protected readonly unidadeLabel = UNIDADE_LABEL;
  protected readonly unidadeSigla = UNIDADE_SIGLA;

  protected readonly insumos = signal<Insumo[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Insumo | null>(null);
  protected readonly busca = signal('');

  protected readonly baixos = computed(() => this.insumos().filter((i) => i.abaixoDoMinimo).length);
  protected readonly filtrados = computed(() => {
    const t = normalizar(this.busca().trim());
    return t ? this.insumos().filter((i) => normalizar(i.nome).includes(t)) : this.insumos();
  });

  private readonly estoqueTpl = viewChild.required<TemplateRef<{ $implicit: Insumo }>>('estoqueTpl');

  protected readonly colunas = computed<DataTableColumn<Insumo>[]>(() => [
    { key: 'nome', header: 'Insumo' },
    { key: 'unidadeMedida', header: 'Unidade', cell: (i) => UNIDADE_LABEL[i.unidadeMedida] },
    { key: 'quantidadeAtual', header: 'Estoque', template: this.estoqueTpl() },
    { key: 'estoqueMinimo', header: 'Mínimo', cell: (i) => qtd(i.estoqueMinimo, this.sigla(i)) },
    {
      key: 'custoUnitarioAtual',
      header: 'Custo unitário (último lote)',
      align: 'right',
      cell: (i) => (i.custoUnitarioAtual === null ? 'Sem compras' : `${brlUnitario(i.custoUnitarioAtual)} / ${this.sigla(i)}`),
    },
  ]);

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    // Sem valor padrao: o usuario precisa escolher a unidade explicitamente
    unidadeMedida: this.fb.control<UnidadeMedida | null>(null, Validators.required),
    // Vazio = 0 no backend (evita "05" ao digitar sobre o zero)
    estoqueMinimo: this.fb.control<number | null>(null, Validators.min(0)),
  });

  private readonly unidadeSelecionada = toSignal(this.form.controls.unidadeMedida.valueChanges, { initialValue: null });
  protected readonly siglaForm = computed(() => {
    const u = this.unidadeSelecionada();
    return u ? UNIDADE_SIGLA[u] : '';
  });

  ngOnInit(): void {
    this.carregando.set(true);
    this.api.listar().subscribe({
      next: (l) => {
        this.insumos.set(l);
        this.carregando.set(false);
        const n = l.filter((i) => i.abaixoDoMinimo).length;
        if (n > 0) this.toast.warning(`${n} insumo(s) abaixo do estoque mínimo.`, 'Estoque baixo');
      },
      error: () => this.carregando.set(false),
    });
  }

  protected sigla(i: Insumo): string {
    return UNIDADE_SIGLA[i.unidadeMedida];
  }

  abrirForm(i?: Insumo): void {
    this.editando.set(i ?? null);
    this.form.reset({ nome: i?.nome ?? '', unidadeMedida: i?.unidadeMedida ?? null, estoqueMinimo: i?.estoqueMinimo || null });
    this.formAberto.set(true);
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  salvar(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const req = { ...v, unidadeMedida: v.unidadeMedida! };
    const atual = this.editando();

    // Troca de unidade = correcao de cadastro: os numeros ja registrados passam a valer na nova unidade
    const trocouUnidade = atual && atual.unidadeMedida !== req.unidadeMedida;
    const temHistorico = atual && (atual.quantidadeAtual > 0 || atual.custoUnitarioAtual !== null || atual.produtosQueUsam.length > 0);
    if (trocouUnidade && temHistorico) {
      const de = UNIDADE_SIGLA[atual.unidadeMedida];
      const para = UNIDADE_SIGLA[req.unidadeMedida];
      const produtos = atual.produtosQueUsam.length ? ` Revise a ficha técnica de: ${atual.produtosQueUsam.join(', ')}.` : '';
      this.confirm
        .ask({
          titulo: `Trocar unidade de ${de} para ${para}?`,
          mensagem:
            `Use isto para corrigir um cadastro errado. Os números já registrados passam a ser lidos em ${para}: ` +
            `estoque ${qtd(atual.quantidadeAtual, de)} → ${qtd(atual.quantidadeAtual, para)}, ` +
            `assim como os lotes de compra e as quantidades nas fichas técnicas.${produtos}`,
          textoConfirmar: 'Trocar unidade',
          perigo: true,
        })
        .subscribe((ok) => ok && this.enviar(atual, req, true));
      return;
    }
    this.enviar(atual, req, false);
  }

  private enviar(atual: Insumo | null, req: InsumoRequest, trocouUnidade: boolean): void {
    this.salvando.set(true);
    (atual ? this.api.atualizar(atual.id, req) : this.api.criar(req)).subscribe({
      next: (salvo) => {
        this.substituir(salvo, !atual);
        this.toast.success(`Insumo ${salvo.nome} ${atual ? 'atualizado' : 'cadastrado'}.`);
        if (trocouUnidade && salvo.produtosQueUsam.length) {
          this.toast.info(`Confira as quantidades na ficha técnica de: ${salvo.produtosQueUsam.join(', ')}.`, 'Unidade alterada');
        }
        this.salvando.set(false);
        this.fecharForm();
      },
      error: () => this.salvando.set(false),
    });
  }

  ajustar(i: Insumo): void {
    this.dialog
      .open<AjusteEstoqueDialogComponent, Insumo, Insumo>(AjusteEstoqueDialogComponent, { data: i, width: '440px', maxWidth: 'calc(100vw - 32px)' })
      .afterClosed()
      .subscribe((atualizado) => {
        if (!atualizado) return;
        this.substituir(atualizado, false);
        this.toast.success(`Estoque de ${atualizado.nome} ajustado.`);
        if (atualizado.abaixoDoMinimo) this.toast.warning(`${atualizado.nome} está abaixo do estoque mínimo.`);
      });
  }

  verLotes(i: Insumo): void {
    this.router.navigate(['/lotes-compra'], { queryParams: { insumoId: i.id } });
  }

  excluir(i: Insumo): void {
    this.confirm
      .ask({ titulo: 'Excluir insumo', mensagem: `Excluir ${i.nome}?`, textoConfirmar: 'Excluir', perigo: true })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.excluir(i.id).subscribe(() => {
          this.insumos.update((l) => l.filter((x) => x.id !== i.id));
          this.toast.success('Insumo excluído.');
        });
      });
  }

  private substituir(salvo: Insumo, novo: boolean): void {
    this.insumos.update((l) =>
      (novo ? [...l, salvo] : l.map((x) => (x.id === salvo.id ? salvo : x))).sort((a, b) => a.nome.localeCompare(b.nome)),
    );
  }
}
