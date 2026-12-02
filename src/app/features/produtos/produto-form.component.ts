import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { ProdutoApi } from '../../core/http/cadastros-api.service';
import { Insumo, Produto, UNIDADE_SIGLA } from '../../core/models/cadastros.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent, CardComponent } from '../../shared/components';
import { brl, brlUnitario, normalizar, pct } from '../../shared/utils/format';

type FichaLinha = FormGroup<{
  insumoId: FormControl<number | null>;
  quantidadeUsada: FormControl<number | null>;
}>;

/** Formulario de produto + editor de ficha tecnica com custo/margem calculados ao vivo. */
@Component({
  selector: 'app-produto-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    ButtonComponent,
    CardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-card [title]="produto() ? 'Editar produto' : 'Novo produto'">
      <form [formGroup]="form" (ngSubmit)="salvar()">
        <div class="grid gap-x-4 sm:grid-cols-3">
          <mat-form-field appearance="outline">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" placeholder="Ex.: Gin Tônica" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Categoria</mat-label>
            <input matInput formControlName="categoria" [matAutocomplete]="auto" placeholder="Ex.: Drinks" />
            <mat-autocomplete #auto="matAutocomplete">
              @for (c of categoriasFiltradas(); track c) {
                <mat-option [value]="c">{{ c }}</mat-option>
              }
            </mat-autocomplete>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Preço de venda</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput type="number" min="0" step="0.01" formControlName="precoVendaAtual" />
          </mat-form-field>
        </div>

        <div class="mt-2 rounded-lg border border-surface-border bg-surface-base/60 p-4">
          <div class="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 class="font-semibold text-zinc-50">Ficha técnica</h3>
              <p class="text-xs text-zinc-400">Quantidade de cada insumo consumida por unidade vendida.</p>
            </div>
            <app-button variant="secondary" size="sm" icon="add" (click)="adicionarLinha()">Adicionar insumo</app-button>
          </div>

          @if (form.controls.fichaTecnica.length === 0) {
            <p class="py-4 text-center text-sm text-zinc-500">
              Sem insumos — o produto não dará baixa no estoque nem terá custo.
            </p>
          }

          <div formArrayName="fichaTecnica" class="flex flex-col gap-1">
            @for (linha of form.controls.fichaTecnica.controls; track linha; let idx = $index) {
              <div [formGroupName]="idx" class="grid grid-cols-[1fr_auto] items-start gap-x-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
                <mat-form-field appearance="outline" class="col-span-2 sm:col-span-1" subscriptSizing="dynamic">
                  <mat-label>Insumo</mat-label>
                  <mat-select formControlName="insumoId">
                    @for (i of insumos(); track i.id) {
                      <mat-option [value]="i.id" [disabled]="jaUsado(i.id, idx)">{{ i.nome }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Quantidade</mat-label>
                  <input matInput type="number" min="0" step="any" formControlName="quantidadeUsada" />
                  <span matTextSuffix>{{ sigla(linha.controls.insumoId.value) }}</span>
                </mat-form-field>
                <p class="hidden pt-4 text-right text-sm text-zinc-400 sm:block">{{ custoLinhaTexto(idx) }}</p>
                <button
                  type="button"
                  class="mt-2 flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-300"
                  aria-label="Remover insumo da ficha"
                  (click)="removerLinha(idx)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </div>
            }
          </div>
        </div>

        <div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <dl class="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt class="inline text-zinc-400">Custo estimado: </dt><dd class="inline font-semibold text-zinc-50">{{ brl(resumo().custo) }}</dd></div>
            <div>
              <dt class="inline text-zinc-400">Margem: </dt>
              <dd class="inline font-semibold" [class]="corMargem(resumo().margem)">{{ pct(resumo().margem) }}</dd>
            </div>
            @if (resumo().incompleto) {
              <div class="text-brand-300">Há insumos sem compra registrada (custo parcial).</div>
            }
          </dl>
          <div class="flex justify-end gap-2">
            <app-button variant="secondary" (click)="cancelar.emit()">Cancelar</app-button>
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
          </div>
        </div>
      </form>
    </app-card>
  `,
})
export class ProdutoFormComponent implements OnInit {
  private readonly api = inject(ProdutoApi);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly produto = input<Produto | null>(null);
  readonly insumos = input.required<Insumo[]>();
  readonly categorias = input<string[]>([]);

  readonly salvo = output<Produto>();
  readonly cancelar = output<void>();

  protected readonly brl = brl;
  protected readonly pct = pct;
  protected readonly salvando = signal(false);

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    categoria: ['', [Validators.required, Validators.maxLength(60)]],
    precoVendaAtual: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    fichaTecnica: this.fb.array<FichaLinha>([]),
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  private readonly insumoPorId = computed(() => new Map(this.insumos().map((i) => [i.id, i])));

  protected readonly categoriasFiltradas = computed(() => {
    const t = normalizar(this.valores().categoria);
    return this.categorias().filter((c) => normalizar(c).includes(t));
  });

  protected readonly resumo = computed(() => {
    const v = this.valores();
    let custo = 0;
    let incompleto = false;
    for (const l of v.fichaTecnica ?? []) {
      if (!l.insumoId) continue;
      const c = this.insumoPorId().get(l.insumoId)?.custoUnitarioAtual;
      if (c === null || c === undefined) incompleto = true;
      else custo += c * (l.quantidadeUsada ?? 0);
    }
    const preco = v.precoVendaAtual ?? 0;
    const margem = preco > 0 ? ((preco - custo) / preco) * 100 : null;
    return { custo, margem, incompleto };
  });

  ngOnInit(): void {
    const p = this.produto();
    if (p) {
      this.form.patchValue({ nome: p.nome, categoria: p.categoria, precoVendaAtual: p.precoVendaAtual });
      p.fichaTecnica.forEach((f) => this.adicionarLinha(f.insumoId, f.quantidadeUsada));
    }
  }

  adicionarLinha(insumoId: number | null = null, quantidade: number | null = null): void {
    this.form.controls.fichaTecnica.push(
      this.fb.group({
        insumoId: this.fb.control<number | null>(insumoId, Validators.required),
        quantidadeUsada: this.fb.control<number | null>(quantidade, [Validators.required, Validators.min(0.001)]),
      }),
    );
  }

  removerLinha(idx: number): void {
    this.form.controls.fichaTecnica.removeAt(idx);
  }

  protected jaUsado(insumoId: number, idxAtual: number): boolean {
    return (this.valores().fichaTecnica ?? []).some((l, i) => i !== idxAtual && l.insumoId === insumoId);
  }

  protected sigla(insumoId: number | null): string {
    const i = insumoId ? this.insumoPorId().get(insumoId) : undefined;
    return i ? UNIDADE_SIGLA[i.unidadeMedida] : '';
  }

  protected custoLinhaTexto(idx: number): string {
    const l = this.valores().fichaTecnica?.[idx];
    const i = l?.insumoId ? this.insumoPorId().get(l.insumoId) : undefined;
    if (!i) return '';
    if (i.custoUnitarioAtual === null) return 'sem compra';
    return `${brlUnitario(i.custoUnitarioAtual)}/${UNIDADE_SIGLA[i.unidadeMedida]} → ${brl(i.custoUnitarioAtual * (l?.quantidadeUsada ?? 0))}`;
  }

  protected corMargem(m: number | null): string {
    if (m === null) return 'text-zinc-400';
    return m < 30 ? 'text-red-300' : m < 60 ? 'text-brand-300' : 'text-emerald-300';
  }

  salvar(): void {
    if (this.form.invalid) return;
    this.salvando.set(true);
    const v = this.form.getRawValue();
    const req = {
      nome: v.nome,
      categoria: v.categoria,
      precoVendaAtual: v.precoVendaAtual!,
      fichaTecnica: v.fichaTecnica.map((l) => ({ insumoId: l.insumoId!, quantidadeUsada: l.quantidadeUsada! })),
    };
    const atual = this.produto();
    (atual ? this.api.atualizar(atual.id, req) : this.api.criar(req)).subscribe({
      next: (p) => {
        this.toast.success(`Produto ${p.nome} ${atual ? 'atualizado' : 'cadastrado'}.`);
        this.salvando.set(false);
        this.salvo.emit(p);
      },
      error: () => this.salvando.set(false),
    });
  }
}
