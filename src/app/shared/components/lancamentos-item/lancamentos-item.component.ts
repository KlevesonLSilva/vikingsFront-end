import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { LancamentoItem } from '../../../core/models/conta.model';

/** Histórico de um item da conta: horário, quantidade (+ lançado / − removido) e quem fez. */
@Component({
  selector: 'app-lancamentos-item',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="space-y-0.5 text-xs text-zinc-500" [attr.aria-label]="'Lançamentos de ' + produtoNome()">
      @for (l of lancamentos(); track l.id) {
        <li class="flex items-baseline gap-2">
          <span class="shrink-0 tabular-nums">{{ quando(l.data) }}</span>
          <span class="shrink-0 tabular-nums" [class]="l.tipo === 'LANCAMENTO' ? 'text-zinc-300' : 'text-red-300'">
            {{ l.tipo === 'LANCAMENTO' ? '+' : '−' }}{{ l.quantidade }}
          </span>
          <span class="min-w-0 truncate">
            {{ l.tipo === 'ESTORNO' ? 'removido · ' : l.tipo === 'PERDA' ? 'perda · ' : '' }}{{ l.usuarioNome }}
          </span>
        </li>
      }
    </ul>
  `,
})
export class LancamentosItemComponent {
  readonly lancamentos = input.required<LancamentoItem[]>();
  readonly produtoNome = input('');

  protected quando(iso: string): string {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }
}
