import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Container padrao com borda e fundo elevado.
 * <app-card title="Resumo"> ... </app-card>
 * Conteudo opcional no rodape: <div card-footer>...</div>
 */
@Component({
  selector: 'app-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // min-w-0: em grids, o card encolhe com a coluna em vez de ser alargado pelo conteudo
  host: { class: 'block min-w-0' },
  template: `
    <section class="rounded-xl border border-surface-border bg-surface shadow-lg shadow-black/20">
      @if (title()) {
        <div class="border-b border-surface-border px-5 py-4">
          <h2 class="text-base font-semibold text-zinc-50">{{ title() }}</h2>
          @if (subtitle()) {
            <p class="text-sm text-zinc-400">{{ subtitle() }}</p>
          }
        </div>
      }
      <div [class]="padded() ? 'p-5' : ''">
        <ng-content />
      </div>
      <ng-content select="[card-footer]" />
    </section>
  `,
})
export class CardComponent {
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly padded = input(true);
}
