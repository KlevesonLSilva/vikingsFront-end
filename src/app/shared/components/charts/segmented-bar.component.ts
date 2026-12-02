import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';

export interface Segmento {
  id: string;
  nome: string;
  valor: number;
  /** Token CSS fixo por entidade. */
  cor: string;
  /** Texto complementar na lista (ex.: '3 pagamentos'). */
  detalhe?: string;
}

/**
 * Parte-de-um-todo: barra segmentada FINA (8px, sem texto, gap de 2px na cor da superficie)
 * + lista com amostra, nome, valor e participacao (a lista faz o papel de legenda).
 */
@Component({
  selector: 'app-segmented-bar',
  standalone: true,
  imports: [MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (total() > 0) {
      <div class="mb-4 flex h-2 w-full gap-[2px]" role="img" [attr.aria-label]="resumo()">
        @for (s of visiveis(); track s.id; let first = $first; let last = $last) {
          <span class="h-full transition-[filter] hover:brightness-125"
            [class.rounded-l-full]="first" [class.rounded-r-full]="last"
            [style.flex-grow]="s.valor" [style.background]="s.cor"
            [matTooltip]="s.nome + ': ' + formatar()(s.valor) + ' (' + s.share + ')'"></span>
        }
      </div>
    }
    <ul class="flex flex-col divide-y divide-white/5">
      @for (s of linhas(); track s.id) {
        <li class="flex items-center gap-3 py-2 text-sm">
          <span class="h-3 w-3 shrink-0 rounded-sm" [style.background]="s.cor" aria-hidden="true"></span>
          <span class="flex-1" style="color: var(--viz-text-primary)">{{ s.nome }}
            @if (s.detalhe) { <span class="text-xs" style="color: var(--viz-text-secondary)"> · {{ s.detalhe }}</span> }
          </span>
          <strong class="tabular-nums" style="color: var(--viz-text-primary)">{{ formatar()(s.valor) }}</strong>
          <span class="w-14 text-right tabular-nums" style="color: var(--viz-text-secondary)">{{ s.share }}</span>
        </li>
      }
    </ul>
  `,
})
export class SegmentedBarComponent {
  readonly segmentos = input.required<Segmento[]>();
  readonly formatar = input<(v: number) => string>((v) => String(v));
  readonly descricao = input('Distribuição');

  protected readonly total = computed(() => this.segmentos().reduce((s, x) => s + x.valor, 0));

  /** Ordem fixa (a cor e a posicao seguem a entidade); parte zerada nao desenha nada. */
  protected readonly linhas = computed(() =>
    this.segmentos().map((s) => ({
      ...s,
      share: this.total() > 0 ? `${((s.valor / this.total()) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—',
    })),
  );
  protected readonly visiveis = computed(() => this.linhas().filter((s) => s.valor > 0));

  protected readonly resumo = computed(
    () => `${this.descricao()}: ` + this.linhas().map((s) => `${s.nome} ${this.formatar()(s.valor)} (${s.share})`).join(', '),
  );
}
