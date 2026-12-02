import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { Produto } from '../../core/models/cadastros.model';
import { ProdutoCardComponent, SearchInputComponent } from '../../shared/components';
import { normalizar } from '../../shared/utils/format';

export interface SelecaoProduto {
  produto: Produto;
  quantidade: number;
}

/**
 * Catalogo do PDV otimizado para toque: busca, categorias, quantidade por toque e cards.
 * Um toque emite (selecionar) — sem modal. Usado na comanda e na venda direta.
 * reservado: quantidades ja separadas (ex.: no carrinho), descontadas do "Restam N" dos cards.
 */
@Component({
  selector: 'app-catalogo-produtos',
  standalone: true,
  imports: [ProdutoCardComponent, SearchInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <div class="mb-3 flex flex-col gap-3 xl:flex-row xl:items-center">
      <app-search-input class="w-full xl:max-w-xs" placeholder="Buscar produto" [(value)]="busca" />
      <div class="flex items-center gap-2" role="radiogroup" aria-label="Quantidade por toque">
        <span class="text-sm text-zinc-400">Qtd/toque</span>
        @for (q of multiplicadores; track q) {
          <button type="button" role="radio" [attr.aria-checked]="multiplicador() === q"
            class="h-9 w-9 rounded-lg border text-sm font-bold transition-colors"
            [class]="multiplicador() === q ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
            (click)="multiplicador.set(q)">{{ q }}</button>
        }
      </div>
    </div>

    <div class="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorias">
      <button type="button" class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors"
        [class]="categoria() === null ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300'"
        (click)="categoria.set(null)">Todos</button>
      @for (cat of categorias(); track cat) {
        <button type="button" class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors"
          [class]="categoria() === cat ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300'"
          (click)="categoria.set(cat)">{{ cat }}</button>
      }
    </div>

    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
      @for (p of filtrados(); track p.id) {
        <app-produto-card [nome]="p.nome" [preco]="p.precoVendaAtual" [subtitulo]="categoria() ? '' : p.categoria"
          [disponivel]="restante(p)" (selecionar)="selecionar.emit({ produto: p, quantidade: multiplicador() })" />
      } @empty {
        <p class="col-span-full py-10 text-center text-zinc-500">Nenhum produto encontrado.</p>
      }
    </div>
  `,
})
export class CatalogoProdutosComponent {
  readonly produtos = input.required<Produto[]>();
  /** produtoId -> quantidade ja reservada (descontada da disponibilidade exibida). */
  readonly reservado = input<ReadonlyMap<number, number>>(new Map());
  readonly selecionar = output<SelecaoProduto>();

  protected readonly multiplicadores = [1, 2, 3, 4, 5];
  protected readonly multiplicador = signal(1);
  protected readonly busca = signal('');
  protected readonly categoria = signal<string | null>(null);

  protected readonly categorias = computed(() =>
    [...new Set(this.produtos().map((p) => p.categoria))].sort((a, b) => a.localeCompare(b)),
  );

  protected readonly filtrados = computed(() => {
    const t = normalizar(this.busca().trim());
    const cat = this.categoria();
    return this.produtos().filter((p) => (!cat || p.categoria === cat) && (!t || normalizar(p.nome).includes(t)));
  });

  /** Disponibilidade descontando o que ja esta reservado; null = venda livre (dose). */
  protected restante(p: Produto): number | null {
    return p.disponivel === null ? null : Math.max(0, p.disponivel - (this.reservado().get(p.id) ?? 0));
  }
}
