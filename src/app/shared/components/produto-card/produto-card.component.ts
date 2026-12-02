import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';

import { brl } from '../../utils/format';

/**
 * Card de produto otimizado para toque (PDV): um toque = uma acao, sem modal.
 * <app-produto-card [nome]="p.nome" [preco]="p.precoVendaAtual" (selecionar)="add(p)" />
 */
@Component({
  selector: 'app-produto-card',
  standalone: true,
  imports: [MatRippleModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button
      type="button"
      matRipple
      [disabled]="disabled()"
      [attr.aria-label]="'Adicionar ' + nome() + ', ' + precoTexto()"
      class="group relative flex h-full min-h-[96px] w-full flex-col justify-between overflow-hidden rounded-xl border border-surface-border bg-surface p-3 text-left transition-colors hover:border-brand-400 hover:bg-surface-raised active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      (click)="selecionar.emit()"
    >
      <span class="line-clamp-2 font-semibold leading-tight text-zinc-50">{{ nome() }}</span>
      <span class="mt-2 flex items-end justify-between gap-2">
        <span class="text-lg font-bold text-brand-300">{{ precoTexto() }}</span>
        <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brand-400 text-zinc-950 opacity-80 group-hover:opacity-100">
          <mat-icon class="!h-5 !w-5 !text-[20px]">add</mat-icon>
        </span>
      </span>
      @if (subtitulo()) {
        <span class="absolute right-2 top-2 text-[10px] uppercase tracking-wide text-zinc-500">{{ subtitulo() }}</span>
      }
    </button>
  `,
})
export class ProdutoCardComponent {
  readonly nome = input.required<string>();
  readonly preco = input.required<number>();
  readonly subtitulo = input<string>();
  readonly disabled = input(false);
  readonly selecionar = output<void>();

  protected precoTexto(): string {
    return brl(this.preco());
  }
}
