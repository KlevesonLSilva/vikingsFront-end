import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { InsumoApi } from '../../core/http/cadastros-api.service';
import { Insumo, UNIDADE_SIGLA } from '../../core/models/cadastros.model';
import { ButtonComponent } from '../../shared/components';
import { qtd } from '../../shared/utils/format';

/** Ajuste manual (inventario/correcao) — define a quantidade absoluta do insumo. */
@Component({
  selector: 'app-ajuste-estoque-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="salvar()" class="p-6">
      <h2 class="text-lg font-semibold text-zinc-50">Ajuste manual de estoque</h2>
      <p class="mb-4 mt-1 text-sm text-zinc-400">
        {{ insumo.nome }} — atual: <strong class="text-zinc-200">{{ qtd(insumo.quantidadeAtual, sigla) }}</strong>
      </p>

      <mat-form-field appearance="outline" class="w-full">
        <mat-label>Nova quantidade</mat-label>
        <input matInput type="number" min="0" step="any" formControlName="novaQuantidade" cdkFocusInitial />
        <span matTextSuffix>{{ sigla }}</span>
      </mat-form-field>

      <mat-form-field appearance="outline" class="w-full">
        <mat-label>Motivo</mat-label>
        <input matInput formControlName="motivo" maxlength="200" placeholder="Ex.: inventário, quebra, correção de lançamento" />
      </mat-form-field>

      <div class="flex justify-end gap-2">
        <app-button variant="secondary" (click)="ref.close()">Cancelar</app-button>
        <app-button type="submit" icon="inventory" [loading]="salvando()" [disabled]="form.invalid">Ajustar</app-button>
      </div>
    </form>
  `,
})
export class AjusteEstoqueDialogComponent {
  protected readonly insumo = inject<Insumo>(MAT_DIALOG_DATA);
  protected readonly ref = inject<MatDialogRef<AjusteEstoqueDialogComponent, Insumo>>(MatDialogRef);
  private readonly api = inject(InsumoApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly qtd = qtd;
  protected readonly sigla = UNIDADE_SIGLA[this.insumo.unidadeMedida];
  protected readonly salvando = signal(false);

  protected readonly form = this.fb.group({
    novaQuantidade: this.fb.control<number | null>(this.insumo.quantidadeAtual, [Validators.required, Validators.min(0)]),
    motivo: ['', [Validators.required, Validators.maxLength(200)]],
  });

  salvar(): void {
    if (this.form.invalid) return;
    this.salvando.set(true);
    const { novaQuantidade, motivo } = this.form.getRawValue();
    this.api.ajustar(this.insumo.id, { novaQuantidade: novaQuantidade!, motivo }).subscribe({
      next: (i) => this.ref.close(i),
      error: () => this.salvando.set(false),
    });
  }
}
