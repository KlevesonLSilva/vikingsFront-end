import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatRippleModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';

import { Conta, tituloConta } from '../../../core/models/conta.model';
import { brl } from '../../utils/format';

/** Card de mesa/conta com status, total e tempo de permanencia. */
@Component({
  selector: 'app-mesa-card',
  standalone: true,
  imports: [MatRippleModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <button
      type="button"
      matRipple
      class="flex h-full w-full flex-col gap-3 rounded-xl border bg-surface p-4 text-left transition-colors hover:bg-surface-raised"
      [class]="borda()"
      [attr.aria-label]="titulo() + ', total ' + total()"
      (click)="abrir.emit()"
    >
      <!-- O nome ocupa a linha inteira; a situação vai embaixo para não espremer o nome -->
      <div class="min-w-0">
        <div class="flex min-w-0 items-center gap-2">
          <mat-icon class="shrink-0" [class]="conta().tipo === 'MEMBRO' ? 'text-sky-300' : 'text-brand-300'">
            {{ conta().tipo === 'MEMBRO' ? 'badge' : 'table_restaurant' }}
          </mat-icon>
          <span class="truncate text-lg font-bold text-zinc-50" [attr.title]="titulo()">{{ titulo() }}</span>
        </div>
        <span class="mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium" [class]="statusClasse()">{{ statusTexto() }}</span>
      </div>
      <div class="flex items-end justify-between">
        <div class="text-sm text-zinc-400">
          <p>{{ conta().quantidadeItens }} item(ns)</p>
          @if (conta().status === 'ABERTA' && conta().totalPago > 0) {
            <p class="text-emerald-300">Pago {{ pago() }} · restante</p>
          }
          <p class="flex items-center gap-1"><mat-icon class="!h-4 !w-4 !text-[16px]">schedule</mat-icon>{{ tempo() }}</p>
        </div>
        <p class="text-2xl font-bold text-zinc-50">{{ total() }}</p>
      </div>
    </button>
  `,
})
export class MesaCardComponent {
  readonly conta = input.required<Conta>();
  /** Instante atual (ms) — passado pelo pai para atualizar o tempo sem timers por card. */
  readonly agora = input<number>(Date.now());
  readonly abrir = output<void>();

  protected readonly titulo = computed(() => tituloConta(this.conta()));
  /** Mostra o que falta receber quando ja houve pagamento (fechada ou membro reaberta com pagamento parcial). */
  protected readonly total = computed(() =>
    brl(this.conta().status === 'FECHADA' || this.conta().totalPago > 0 ? this.conta().saldoRestante : this.conta().totalVenda),
  );

  protected readonly tempo = computed(() => {
    const min = Math.max(0, Math.floor((this.agora() - new Date(this.conta().dataAbertura).getTime()) / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
  });

  protected readonly pago = computed(() => brl(this.conta().totalPago));

  protected readonly statusTexto = computed(() =>
    this.conta().status === 'FECHADA' ? 'Aguardando pagamento' : this.conta().quantidadeItens ? 'Em consumo' : 'Livre',
  );

  protected readonly statusClasse = computed(() =>
    this.conta().status === 'FECHADA'
      ? 'bg-sky-500/15 text-sky-300'
      : this.conta().quantidadeItens
        ? 'bg-emerald-500/15 text-emerald-300'
        : 'bg-zinc-700/50 text-zinc-300',
  );

  protected readonly borda = computed(() =>
    this.conta().status === 'FECHADA' ? 'border-sky-500/40' : 'border-surface-border hover:border-brand-400',
  );
}
