import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';

import { brl } from '../../utils/format';

/** Abaixo disto o card avisa "Restam N". */
const POUCOS = 5;

/**
 * Card de produto otimizado para toque (PDV): um toque = uma acao, sem modal.
 * disponivel: unidades que o estoque permite vender (0 = esgotado; null = nao controla estoque).
 * <app-produto-card [nome]="p.nome" [preco]="p.precoVendaAtual" [disponivel]="p.disponivel" (selecionar)="add(p)" />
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
      [matRippleDisabled]="bloqueado()"
      [disabled]="bloqueado()"
      [attr.aria-label]="rotuloAcessivel()"
      class="group relative flex h-full min-h-[96px] w-full flex-col justify-between overflow-hidden rounded-xl border border-surface-border bg-surface p-3 text-left transition-colors enabled:hover:border-brand-400 enabled:hover:bg-surface-raised enabled:active:scale-[0.98] disabled:cursor-not-allowed"
      (click)="selecionar.emit()"
    >
      <span class="block" [class.pr-20]="esgotado() || poucos()">
        <span class="line-clamp-2 font-semibold leading-tight" [class]="esgotado() ? 'text-zinc-500' : 'text-zinc-50'">{{ nome() }}</span>
        <!-- categoria abaixo do nome (no canto, colidia com nomes longos) -->
        @if (subtitulo()) {
          <span class="mt-0.5 block truncate text-[10px] uppercase tracking-wide text-zinc-500">{{ subtitulo() }}</span>
        }
      </span>
      <span class="mt-2 flex items-end justify-between gap-2">
        <span class="text-lg font-bold" [class]="esgotado() ? 'text-zinc-500 line-through' : 'text-brand-300'">{{ precoTexto() }}</span>
        @if (!esgotado()) {
          <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brand-400 text-zinc-950 opacity-80 group-hover:opacity-100">
            <mat-icon class="!h-5 !w-5 !text-[20px]">add</mat-icon>
          </span>
        }
      </span>
      @if (esgotado()) {
        <span class="absolute right-2 top-2 flex items-center gap-0.5 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300">
          <mat-icon class="!h-3.5 !w-3.5 !text-[14px]">block</mat-icon>Esgotado
        </span>
      } @else if (poucos()) {
        <span class="absolute right-2 top-2 flex items-center gap-0.5 rounded-full bg-brand-400/15 px-2 py-0.5 text-[11px] font-semibold text-brand-300">
          <mat-icon class="!h-3.5 !w-3.5 !text-[14px]">warning</mat-icon>Restam {{ disponivel() }}
        </span>
      }
    </button>
  `,
})
export class ProdutoCardComponent {
  readonly nome = input.required<string>();
  readonly preco = input.required<number>();
  readonly subtitulo = input<string>();
  readonly disabled = input(false);
  readonly disponivel = input<number | null | undefined>(null);
  readonly selecionar = output<void>();

  protected readonly esgotado = computed(() => this.disponivel() === 0);
  protected readonly poucos = computed(() => {
    const d = this.disponivel();
    return d !== null && d !== undefined && d > 0 && d <= POUCOS;
  });
  protected readonly bloqueado = computed(() => this.disabled() || this.esgotado());

  protected readonly rotuloAcessivel = computed(() => {
    const base = `${this.nome()}, ${this.precoTexto()}`;
    if (this.esgotado()) return `${base}, esgotado`;
    if (this.poucos()) return `Adicionar ${base}, restam ${this.disponivel()}`;
    return `Adicionar ${base}`;
  });

  protected precoTexto(): string {
    return brl(this.preco());
  }
}
