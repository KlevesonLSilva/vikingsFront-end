import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRippleModule } from '@angular/material/core';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTES: Record<ButtonVariant, string> = {
  primary: 'bg-brand-400 text-zinc-950 hover:bg-brand-300 active:bg-brand-500',
  secondary: 'bg-surface-raised text-zinc-100 border border-surface-border hover:bg-zinc-700',
  danger: 'bg-red-600 text-white hover:bg-red-500 active:bg-red-700',
  ghost: 'bg-transparent text-brand-300 hover:bg-brand-400/10',
};

const TAMANHOS: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-14 px-6 text-base gap-2', // alvos grandes para toque (PDV)
};

/**
 * Botao padrao do sistema.
 * <app-button variant="primary" icon="add" [loading]="salvando()" type="submit">Salvar</app-button>
 */
@Component({
  selector: 'app-button',
  standalone: true,
  imports: [MatIconModule, MatProgressSpinnerModule, MatRippleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.w-full]': 'fullWidth()', class: 'inline-block' },
  template: `
    <button
      matRipple
      [type]="type()"
      [disabled]="disabled() || loading()"
      [attr.aria-busy]="loading()"
      [attr.aria-label]="ariaLabel() || null"
      [class]="classes()"
    >
      @if (loading()) {
        <mat-spinner diameter="18" strokeWidth="2.5" class="!stroke-current" />
      } @else if (icon()) {
        <mat-icon class="!h-5 !w-5 !text-[20px]">{{ icon() }}</mat-icon>
      }
      <ng-content />
    </button>
  `,
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly icon = input<string>();
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly fullWidth = input(false);
  readonly ariaLabel = input<string>();

  protected readonly classes = computed(() =>
    [
      'relative inline-flex items-center justify-center overflow-hidden rounded-lg font-semibold',
      'transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50',
      VARIANTES[this.variant()],
      TAMANHOS[this.size()],
      this.fullWidth() ? 'w-full' : '',
    ].join(' '),
  );
}
