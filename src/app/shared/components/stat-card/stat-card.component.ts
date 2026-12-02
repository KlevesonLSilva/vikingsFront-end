import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Indicador numerico compacto (dashboards, resumo de caixa).
 * delta opcional: variacao % vs periodo anterior; a cor combina direcao x "subir e bom",
 * sempre acompanhada de seta e sinal (nunca so cor).
 */
@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex h-full items-center gap-4 rounded-xl border border-surface-border bg-surface p-5">
      @if (icon()) {
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300">
          <mat-icon>{{ icon() }}</mat-icon>
        </span>
      }
      <div class="min-w-0">
        <p class="text-sm text-zinc-400">{{ label() }}</p>
        <p class="truncate text-2xl font-semibold text-zinc-50">{{ value() }}</p>
        @if (deltaInfo(); as d) {
          <p class="flex items-center gap-0.5 text-xs font-medium" [style.color]="d.cor">
            <mat-icon class="!h-4 !w-4 !text-[16px]">{{ d.icone }}</mat-icon>{{ d.texto }}
            <span class="ml-1 font-normal text-zinc-500">{{ deltaRotulo() }}</span>
          </p>
        } @else if (hint()) {
          <p class="text-xs text-zinc-500">{{ hint() }}</p>
        }
      </div>
    </div>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input<string>();
  readonly hint = input<string>();
  /** Variacao percentual (ex.: 12.5 = +12,5%). null/undefined = sem comparativo. */
  readonly delta = input<number | null | undefined>(undefined);
  readonly subirEhBom = input(true);
  readonly deltaRotulo = input('vs período anterior');

  protected readonly deltaInfo = computed(() => {
    const d = this.delta();
    if (d === null || d === undefined || !Number.isFinite(d)) return null;
    const neutro = Math.abs(d) < 0.05;
    const bom = neutro ? null : (d > 0) === this.subirEhBom();
    return {
      icone: neutro ? 'trending_flat' : d > 0 ? 'trending_up' : 'trending_down',
      texto: `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`,
      cor: bom === null ? 'var(--viz-text-secondary)' : bom ? 'var(--viz-good)' : 'var(--viz-critical)',
    };
  });
}
