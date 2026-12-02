import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { ItemConta } from '../../core/models/conta.model';
import { ButtonComponent, QuantityStepperComponent } from '../../shared/components';
import { brl } from '../../shared/utils/format';

export interface RemocaoItem {
  quantidade: number;
  devolverAoEstoque: boolean;
  motivo: string | null;
}

@Component({
  selector: 'app-remover-item-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, ButtonComponent, QuantityStepperComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6">
      <h2 class="text-lg font-semibold text-zinc-50">Remover item</h2>
      <p class="mb-4 text-sm text-zinc-400">{{ item.produtoNome }} — {{ item.quantidade }} × {{ brl(item.valorUnitario) }}</p>

      @if (item.quantidade > 1) {
        <div class="mb-4 flex items-center justify-between gap-3">
          <span class="text-sm text-zinc-300">Quantidade a remover</span>
          <app-quantity-stepper [(value)]="quantidade" [min]="1" [max]="item.quantidade" />
        </div>
      }

      <p class="mb-2 text-sm text-zinc-300">Motivo da remoção</p>
      <div class="mb-4 flex flex-col gap-2" role="radiogroup" aria-label="Motivo da remoção">
        @for (o of opcoes; track o.devolver) {
          <button type="button" role="radio" [attr.aria-checked]="devolver() === o.devolver"
            class="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors"
            [class]="devolver() === o.devolver ? o.ativo : 'border-surface-border hover:border-zinc-500'"
            (click)="devolver.set(o.devolver)">
            <mat-icon class="mt-0.5 shrink-0">{{ o.icone }}</mat-icon>
            <span>
              <span class="block font-semibold text-zinc-50">{{ o.titulo }}</span>
              <span class="block text-sm text-zinc-400">{{ o.descricao }}</span>
            </span>
          </button>
        }
      </div>

      @if (devolver() === false) {
        <mat-form-field appearance="outline" class="w-full">
          <mat-label>Observação (opcional)</mat-label>
          <input matInput [ngModel]="motivo()" (ngModelChange)="motivo.set($event)" maxlength="200" placeholder="Ex.: copo quebrado, drink devolvido" />
        </mat-form-field>
      }

      <div class="flex justify-end gap-2">
        <app-button variant="secondary" (click)="ref.close()">Cancelar</app-button>
        <app-button variant="danger" icon="delete" [disabled]="devolver() === null" (click)="confirmar()">
          Remover {{ quantidade() }}
        </app-button>
      </div>
    </div>
  `,
})
export class RemoverItemDialogComponent {
  protected readonly item = inject<ItemConta>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<RemoverItemDialogComponent, RemocaoItem>>(MatDialogRef);
  protected readonly brl = brl;

  protected readonly quantidade = signal(1);
  protected readonly devolver = signal<boolean | null>(null);
  protected readonly motivo = signal('');

  protected readonly opcoes = [
    {
      devolver: true,
      icone: 'undo',
      titulo: 'Erro de lançamento',
      descricao: 'O item não foi preparado. Os insumos voltam ao estoque.',
      ativo: 'border-sky-400 bg-sky-500/10 text-sky-300',
    },
    {
      devolver: false,
      icone: 'broken_image',
      titulo: 'Desperdício / quebra',
      descricao: 'O item foi preparado e perdido. Insumos não voltam; registra perda.',
      ativo: 'border-red-400 bg-red-500/10 text-red-300',
    },
  ];

  confirmar(): void {
    const d = this.devolver();
    if (d === null) return;
    this.ref.close({ quantidade: this.quantidade(), devolverAoEstoque: d, motivo: this.motivo().trim() || null });
  }
}
