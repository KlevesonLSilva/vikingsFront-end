import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { ItemApi } from '../../core/http/item-api.service';
import { Item, ItemRequest, TipoItem } from '../../core/models/item.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent, CardComponent, ConfirmDialogService } from '../../shared/components';
import { MoedaInputDirective } from '../../shared/directives';
import { normalizar, qtd } from '../../shared/utils/format';

/**
 * Cadastro simplificado de item: o que se vende, com preco e tipo.
 * UNIDADE controla estoque (lata, garrafa); DOSE e venda livre (sem quantidade, sempre vende).
 */
@Component({
  selector: 'app-item-form',
  standalone: true,
  imports: [ReactiveFormsModule, MatAutocompleteModule, MatFormFieldModule, MatIconModule, MatInputModule, ButtonComponent, CardComponent, MoedaInputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-card [title]="item() ? 'Editar item' : 'Novo item'">
      <form [formGroup]="form" (ngSubmit)="salvar()">
        <p class="mb-2 text-sm text-zinc-300">Como este item é vendido?</p>
        <div class="mb-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Tipo do item">
          @for (t of tipos; track t.valor) {
            <button type="button" role="radio" [attr.aria-checked]="tipo() === t.valor"
              class="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors"
              [class]="tipo() === t.valor ? 'border-brand-400 bg-brand-400/10' : 'border-surface-border hover:border-zinc-500'"
              (click)="form.controls.tipo.setValue(t.valor)">
              <mat-icon class="mt-0.5 shrink-0" [class]="tipo() === t.valor ? 'text-brand-300' : 'text-zinc-400'">{{ t.icone }}</mat-icon>
              <span>
                <span class="block font-semibold text-zinc-50">{{ t.titulo }}</span>
                <span class="block text-sm text-zinc-400">{{ t.descricao }}</span>
              </span>
            </button>
          }
        </div>

        <div class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
          <mat-form-field appearance="outline" class="lg:col-span-2">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" [placeholder]="tipo() === 'DOSE' ? 'Ex.: Dose Jack Daniels' : 'Ex.: Coca-Cola lata'" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Categoria</mat-label>
            <input matInput formControlName="categoria" [matAutocomplete]="auto" placeholder="Ex.: Refrigerantes" />
            <mat-autocomplete #auto="matAutocomplete">
              @for (c of categoriasFiltradas(); track c) {
                <mat-option [value]="c">{{ c }}</mat-option>
              }
            </mat-autocomplete>
          </mat-form-field>
          <mat-form-field appearance="outline" floatLabel="always">
            <mat-label>Preço de venda</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appMoeda placeholder="0,00" formControlName="precoVenda" />
          </mat-form-field>

          @if (tipo() === 'UNIDADE') {
            <mat-form-field appearance="outline">
              <mat-label>Estoque mínimo</mat-label>
              <input matInput type="number" min="0" step="1" formControlName="estoqueMinimo" placeholder="0" />
              <span matTextSuffix>un</span>
              <mat-hint>Avisa quando chegar nesta quantidade</mat-hint>
            </mat-form-field>
          } @else {
            <mat-form-field appearance="outline">
              <mat-label>Doses por garrafa</mat-label>
              <input matInput type="number" min="1" step="1" formControlName="dosesPorGarrafa" placeholder="Ex.: 15" />
              <span matTextSuffix>doses</span>
              <mat-hint>Preencha para lançar a compra da garrafa e calcular o custo sozinho</mat-hint>
            </mat-form-field>

            @if (controlaGarrafa()) {
              <mat-form-field appearance="outline">
                <mat-label>Estoque mínimo</mat-label>
                <input matInput type="number" min="0" step="1" formControlName="estoqueMinimo" placeholder="0" />
                <span matTextSuffix>doses</span>
                <mat-hint>Avisa quando restarem estas doses</mat-hint>
              </mat-form-field>
            } @else {
              <mat-form-field appearance="outline" floatLabel="always">
                <mat-label>Custo por dose (opcional)</mat-label>
                <span matTextPrefix>R$&nbsp;</span>
                <input matInput appMoeda placeholder="0,00" formControlName="custoDose" />
                <mat-hint>Sem doses por garrafa, o custo é digitado à mão</mat-hint>
              </mat-form-field>
            }
          }
        </div>

        <div class="mt-2 flex justify-end gap-2">
          <app-button variant="secondary" (click)="cancelar.emit()">Cancelar</app-button>
          <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
        </div>
      </form>
    </app-card>
  `,
})
export class ItemFormComponent implements OnInit {
  private readonly api = inject(ItemApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly fb = inject(NonNullableFormBuilder);

  /** null = novo item. */
  readonly item = input<Item | null>(null);
  readonly categorias = input<string[]>([]);
  readonly salvo = output<Item>();
  readonly cancelar = output<void>();

  protected readonly salvando = signal(false);
  protected readonly tipos: { valor: TipoItem; titulo: string; descricao: string; icone: string }[] = [
    { valor: 'UNIDADE', titulo: 'Por unidade (controla estoque)', descricao: 'Lata, long neck, garrafa fechada. A compra soma e a venda baixa.', icone: 'inventory_2' },
    { valor: 'DOSE', titulo: 'Por dose (venda livre)', descricao: 'Compra-se a garrafa e vende-se a dose. A venda nunca é bloqueada.', icone: 'local_bar' },
  ];

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    categoria: ['', Validators.maxLength(60)],
    precoVenda: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    tipo: this.fb.control<TipoItem>('UNIDADE'),
    estoqueMinimo: this.fb.control<number | null>(null, Validators.min(0)),
    custoDose: this.fb.control<number | null>(null, Validators.min(0)),
    dosesPorGarrafa: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(999)]),
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly tipo = computed(() => this.valores().tipo ?? 'UNIDADE');
  /** Dose com "doses por garrafa": passa a contar estoque em doses e a aceitar compras. */
  protected readonly controlaGarrafa = computed(() => !!this.valores().dosesPorGarrafa);
  protected readonly categoriasFiltradas = computed(() => {
    const t = normalizar(this.valores().categoria);
    return this.categorias().filter((c) => normalizar(c).includes(t));
  });

  ngOnInit(): void {
    const i = this.item();
    if (i) {
      this.form.setValue({
        nome: i.nome,
        categoria: i.categoria,
        precoVenda: i.precoVenda,
        tipo: i.tipo,
        estoqueMinimo: i.estoqueMinimo || null,
        custoDose: i.tipo === 'DOSE' && !i.dosesPorGarrafa ? (i.custoUnitario ?? null) : null,
        // `?? null` e obrigatorio: setValue lanca erro com undefined e o formulario abriria vazio
        // (acontece quando o backend ainda nao conhece o campo).
        dosesPorGarrafa: i.dosesPorGarrafa ?? null,
      });
    }
  }

  salvar(): void {
    if (this.form.invalid) return;
    const atual = this.item();
    const v = this.form.getRawValue();
    // Unidade -> Dose com estoque: confirmar, pois a quantidade deixa de ser controlada
    if (atual && atual.tipo === 'UNIDADE' && v.tipo === 'DOSE' && (atual.quantidadeAtual ?? 0) > 0) {
      this.confirm
        .ask({
          titulo: 'Mudar para venda por dose?',
          mensagem: v.dosesPorGarrafa
            ? `${atual.nome} tem ${qtd(atual.quantidadeAtual, 'un')} em estoque, que passarão a contar como doses. As vendas continuam baixando o estoque, mas nunca serão bloqueadas.`
            : `${atual.nome} tem ${qtd(atual.quantidadeAtual, 'un')} em estoque. Como dose, as vendas deixam de baixar o estoque e nunca serão bloqueadas.`,
          textoConfirmar: 'Mudar para dose',
          perigo: true,
        })
        .subscribe((ok) => ok && this.enviar());
      return;
    }
    this.enviar();
  }

  private enviar(): void {
    const v = this.form.getRawValue();
    const atual = this.item();
    const req: ItemRequest = {
      nome: v.nome,
      categoria: v.categoria || null,
      precoVenda: v.precoVenda!,
      tipo: v.tipo,
      estoqueMinimo: v.tipo === 'UNIDADE' || v.dosesPorGarrafa ? v.estoqueMinimo : null,
      custoDose: v.tipo === 'DOSE' && !v.dosesPorGarrafa ? v.custoDose : null,
      dosesPorGarrafa: v.tipo === 'DOSE' ? v.dosesPorGarrafa : null,
    };
    this.salvando.set(true);
    (atual ? this.api.atualizar(atual.id, req) : this.api.criar(req)).subscribe({
      next: (salvo) => {
        this.toast.success(`${salvo.nome} ${atual ? 'atualizado' : 'cadastrado'}.`);
        if (!atual && salvo.tipo === 'UNIDADE') this.toast.info('Registre uma compra para dar entrada no estoque.');
        this.salvando.set(false);
        this.salvo.emit(salvo);
      },
      error: () => this.salvando.set(false),
    });
  }
}
