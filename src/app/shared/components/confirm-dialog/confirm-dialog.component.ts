import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

import { ButtonComponent } from '../button/button.component';

export interface ConfirmDialogData {
  titulo: string;
  mensagem: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  /** Destaca a acao como destrutiva (botao vermelho). */
  perigo?: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [MatDialogModule, MatIconModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6">
      <div class="mb-4 flex items-start gap-3">
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          [class]="data.perigo ? 'bg-red-500/15 text-red-400' : 'bg-brand-400/15 text-brand-300'"
        >
          <mat-icon>{{ data.perigo ? 'warning' : 'help' }}</mat-icon>
        </span>
        <div>
          <h2 class="text-lg font-semibold text-zinc-50">{{ data.titulo }}</h2>
          <p class="mt-1 text-sm text-zinc-300">{{ data.mensagem }}</p>
        </div>
      </div>
      <div class="flex justify-end gap-2">
        <app-button variant="secondary" (click)="ref.close(false)">{{ data.textoCancelar ?? 'Cancelar' }}</app-button>
        <app-button [variant]="data.perigo ? 'danger' : 'primary'" (click)="ref.close(true)" cdkFocusInitial>
          {{ data.textoConfirmar ?? 'Confirmar' }}
        </app-button>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<ConfirmDialogComponent, boolean>>(MatDialogRef);
}
