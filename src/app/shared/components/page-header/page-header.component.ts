import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Cabecalho de pagina com titulo, subtitulo e area de acoes (ng-content).
 * <app-page-header title="Produtos" subtitle="..." icon="local_bar"> <app-button>Novo</app-button> </app-page-header>
 */
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3">
        @if (icon()) {
          <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-400/15 text-brand-300">
            <mat-icon>{{ icon() }}</mat-icon>
          </span>
        }
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-zinc-50">{{ title() }}</h1>
          @if (subtitle()) {
            <p class="text-sm text-zinc-400">{{ subtitle() }}</p>
          }
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ng-content />
      </div>
    </header>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly icon = input<string>();
}
