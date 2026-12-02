import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONS: Record<BadgeTone, string> = {
  success: 'bg-emerald-500/15 text-emerald-300',
  warning: 'bg-brand-400/15 text-brand-300',
  danger: 'bg-red-500/15 text-red-300',
  info: 'bg-sky-500/15 text-sky-300',
  neutral: 'bg-zinc-700/50 text-zinc-300',
};

/** Etiqueta de status. <app-badge tone="warning" icon="warning">Baixo</app-badge> */
@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="classes()">
      @if (icon()) {
        <mat-icon class="!h-4 !w-4 !text-[16px]">{{ icon() }}</mat-icon>
      }
      <ng-content />
    </span>
  `,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('neutral');
  readonly icon = input<string>();

  protected readonly classes = computed(
    () => `inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONS[this.tone()]}`,
  );
}
