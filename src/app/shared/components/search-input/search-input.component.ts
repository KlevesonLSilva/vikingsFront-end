import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Campo de busca com two-way binding via signal: <app-search-input [(value)]="busca" /> */
@Component({
  selector: 'app-search-input',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <label class="flex h-10 items-center gap-2 rounded-lg border border-surface-border bg-surface px-3 focus-within:border-brand-400">
      <mat-icon class="!h-5 !w-5 !text-[20px] text-zinc-500">search</mat-icon>
      <input
        type="search"
        class="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        [placeholder]="placeholder()"
        [attr.aria-label]="placeholder()"
        [value]="value()"
        (input)="value.set($any($event.target).value)"
      />
      @if (value()) {
        <button type="button" class="flex text-zinc-500 hover:text-zinc-200" aria-label="Limpar busca" (click)="value.set('')">
          <mat-icon class="!h-5 !w-5 !text-[20px]">close</mat-icon>
        </button>
      }
    </label>
  `,
})
export class SearchInputComponent {
  readonly value = model('');
  readonly placeholder = input('Buscar...');
}
