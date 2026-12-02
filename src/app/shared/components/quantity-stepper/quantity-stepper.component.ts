import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Seletor numerico grande para toque. <app-quantity-stepper [(value)]="qtd" [min]="1" [max]="10" /> */
@Component({
  selector: 'app-quantity-stepper',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inline-flex items-center overflow-hidden rounded-lg border border-surface-border" role="group" [attr.aria-label]="label()">
      <button type="button" class="flex h-11 w-11 items-center justify-center text-zinc-200 hover:bg-white/5 disabled:opacity-40"
        [disabled]="value() <= min()" aria-label="Diminuir" (click)="value.set(value() - 1)">
        <mat-icon>remove</mat-icon>
      </button>
      <span class="min-w-12 px-2 text-center text-lg font-bold text-zinc-50" aria-live="polite">{{ value() }}</span>
      <button type="button" class="flex h-11 w-11 items-center justify-center text-zinc-200 hover:bg-white/5 disabled:opacity-40"
        [disabled]="value() >= max()" aria-label="Aumentar" (click)="value.set(value() + 1)">
        <mat-icon>add</mat-icon>
      </button>
    </div>
  `,
})
export class QuantityStepperComponent {
  readonly value = model(1);
  readonly min = input(1);
  readonly max = input(999);
  readonly label = input('Quantidade');
}
