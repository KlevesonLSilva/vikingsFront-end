import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';

export interface BarItem {
  id: string;
  nome: string;
  valor: number;
}

/**
 * Barras horizontais ordenadas (maior primeiro), uma unica cor (categorias nominais).
 * Lista de barras: nome e valor numa linha, barra (12px, ponta arredondada 4px, base reta)
 * na faixa abaixo, todas alinhadas na mesma base; tooltip por barra com a participacao.
 */
@Component({
  selector: 'app-bar-list',
  standalone: true,
  imports: [MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="flex flex-col gap-2" [attr.aria-label]="descricao()">
      @for (b of barras(); track b.id) {
        <li tabindex="0"
          class="group rounded-md px-1 py-1 outline-none hover:bg-white/[0.04] focus-visible:bg-white/[0.06]"
          [matTooltip]="b.nome + ': ' + formatar()(b.valor) + ' (' + b.share + ' do total)'"
          [attr.aria-label]="b.nome + ': ' + formatar()(b.valor) + ', ' + b.share + ' do total'">
          <span class="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span class="truncate" style="color: var(--viz-text-primary)">{{ b.nome }}</span>
            <span class="shrink-0 tabular-nums" style="color: var(--viz-text-secondary)">{{ formatar()(b.valor) }}</span>
          </span>
          <!-- faixa propria: a largura da barra e exatamente proporcional ao maior valor -->
          <span class="block h-3 w-full">
            <span class="block h-full rounded-r transition-[filter] group-hover:brightness-125 group-focus-visible:brightness-125"
              [style.width.%]="b.pct" [style.min-width.px]="b.valor > 0 ? 3 : 0" [style.background]="cor()"></span>
          </span>
        </li>
      } @empty {
        <li class="py-6 text-center text-sm text-zinc-500">Sem dados no período.</li>
      }
    </ul>
  `,
})
export class BarListComponent {
  readonly itens = input.required<BarItem[]>();
  readonly cor = input('var(--viz-series-1)');
  readonly formatar = input<(v: number) => string>((v) => String(v));
  readonly descricao = input('Barras');

  protected readonly barras = computed(() => {
    const itens = [...this.itens()].sort((a, b) => b.valor - a.valor);
    const max = Math.max(0, ...itens.map((i) => i.valor));
    const total = itens.reduce((s, i) => s + i.valor, 0);
    return itens.map((i) => ({
      ...i,
      pct: max > 0 ? (i.valor / max) * 100 : 0,
      share: total > 0 ? `${((i.valor / total) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '0%',
    }));
  });
}
