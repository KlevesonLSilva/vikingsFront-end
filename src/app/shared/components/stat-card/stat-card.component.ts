import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Indicador numerico compacto (dashboards, resumo de caixa). */
@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex items-center gap-4 rounded-xl border border-surface-border bg-surface p-5">
      @if (icon()) {
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300">
          <mat-icon>{{ icon() }}</mat-icon>
        </span>
      }
      <div class="min-w-0">
        <p class="text-sm text-zinc-400">{{ label() }}</p>
        <p class="truncate text-2xl font-bold text-zinc-50">{{ value() }}</p>
        @if (hint()) {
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
}
