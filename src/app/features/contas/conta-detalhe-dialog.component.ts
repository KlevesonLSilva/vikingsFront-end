import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { ContaApi } from '../../core/http/conta-api.service';
import { Conta, METODO_ICONE, METODO_LABEL, tituloConta } from '../../core/models/conta.model';
import { BadgeComponent, ButtonComponent, LancamentosItemComponent } from '../../shared/components';
import { brl } from '../../shared/utils/format';

/** Detalhe (somente leitura) de uma conta encerrada: produtos com seus lançamentos e os pagamentos. */
@Component({
  selector: 'app-conta-detalhe-dialog',
  standalone: true,
  imports: [MatDialogModule, MatIconModule, MatProgressBarModule, BadgeComponent, ButtonComponent, LancamentosItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex max-h-[85vh] flex-col">
      @if (conta(); as c) {
        <header class="border-b border-surface-border p-5">
          <div class="flex items-start justify-between gap-3">
            <h2 class="min-w-0 truncate text-lg font-semibold text-zinc-50">{{ titulo(c) }}</h2>
            <app-badge class="shrink-0" [tone]="c.status === 'PAGA' ? 'success' : 'warning'" [icon]="c.status === 'PAGA' ? 'task_alt' : 'hourglass_top'">
              {{ c.status === 'PAGA' ? 'Paga' : 'Aguardando pagamento' }}
            </app-badge>
          </div>
          <p class="mt-1 text-sm text-zinc-400">
            {{ c.tipo === 'MEMBRO' ? 'Conta de membro' : 'Conta avulsa (não membro)' }} · aberta por {{ c.abertaPorNome }} em {{ quando(c.dataAbertura) }}
            @if (c.dataFechamento) { · fechada em {{ quando(c.dataFechamento) }} }
          </p>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto p-5">
          <h3 class="mb-2 font-semibold text-zinc-50">Produtos e lançamentos</h3>
          <ul class="mb-6 divide-y divide-surface-border rounded-lg border border-surface-border">
            @for (i of c.itens; track i.id) {
              <li class="px-3 py-2.5 text-sm">
                <div class="flex items-baseline gap-3">
                  <span class="shrink-0 font-semibold tabular-nums text-brand-300">{{ i.quantidade }}×</span>
                  <span class="min-w-0 flex-1 truncate text-zinc-100">{{ i.produtoNome }}</span>
                  <span class="shrink-0 tabular-nums text-zinc-400">{{ brl(i.valorUnitario) }} un.</span>
                  <span class="w-24 shrink-0 text-right font-semibold tabular-nums text-zinc-50">{{ brl(i.subtotal) }}</span>
                </div>
                @if (i.lancamentos?.length) {
                  <app-lancamentos-item class="mt-1 block pl-8" [lancamentos]="i.lancamentos!" [produtoNome]="i.produtoNome" />
                } @else {
                  <p class="mt-1 pl-8 text-xs text-zinc-500">Sem horário registrado (lançado antes do histórico existir).</p>
                }
              </li>
            } @empty {
              <li class="px-3 py-4 text-center text-sm text-zinc-500">Conta sem produtos.</li>
            }
          </ul>

          <h3 class="mb-2 font-semibold text-zinc-50">Formas de pagamento</h3>
          <ul class="mb-6 divide-y divide-surface-border rounded-lg border border-surface-border text-sm">
            @for (p of c.pagamentos; track p.id) {
              <li class="flex items-center gap-2 px-3 py-2.5">
                <mat-icon class="!h-5 !w-5 !text-[20px] text-zinc-400" aria-hidden="true">{{ icone[p.metodo] }}</mat-icon>
                <span class="flex-1 text-zinc-100">{{ label[p.metodo] }}</span>
                <span class="tabular-nums text-zinc-400">{{ quando(p.dataPagamento) }}</span>
                <span class="w-24 text-right font-semibold tabular-nums text-zinc-50">{{ brl(p.valorPago) }}</span>
              </li>
            } @empty {
              <li class="px-3 py-4 text-center text-zinc-500">Nenhum pagamento registrado.</li>
            }
          </ul>

          <dl class="grid grid-cols-3 gap-2 text-center">
            <div class="rounded-lg bg-surface-base p-3"><dt class="text-xs text-zinc-400">Total</dt><dd class="text-lg font-bold tabular-nums text-zinc-50">{{ brl(c.totalVenda) }}</dd></div>
            <div class="rounded-lg bg-surface-base p-3"><dt class="text-xs text-zinc-400">Pago</dt><dd class="text-lg font-bold tabular-nums text-emerald-300">{{ brl(c.totalPago) }}</dd></div>
            <div class="rounded-lg p-3" [class]="c.saldoRestante > 0 ? 'bg-brand-400/15' : 'bg-surface-base'">
              <dt class="text-xs" [class]="c.saldoRestante > 0 ? 'text-brand-300' : 'text-zinc-400'">Restante</dt>
              <dd class="text-lg font-bold tabular-nums" [class]="c.saldoRestante > 0 ? 'text-brand-300' : 'text-zinc-50'">{{ brl(c.saldoRestante) }}</dd>
            </div>
          </dl>
          @if (c.totalCusto !== null) {
            <p class="mt-3 text-right text-sm text-zinc-400">Custo dos itens: <strong class="tabular-nums text-zinc-200">{{ brl(c.totalCusto) }}</strong></p>
          }
        </div>

        <footer class="flex justify-end gap-2 border-t border-surface-border p-4">
          @if (c.status === 'FECHADA') {
            <app-button variant="secondary" icon="point_of_sale" (click)="irParaPdv(c)">Receber no PDV</app-button>
          }
          <app-button (click)="ref.close()">Fechar</app-button>
        </footer>
      } @else {
        <div class="p-6">
          @if (erro()) {
            <p class="mb-4 text-sm text-zinc-300">Não foi possível carregar a conta.</p>
            <div class="flex justify-end"><app-button (click)="ref.close()">Fechar</app-button></div>
          } @else {
            <p class="mb-3 text-sm text-zinc-400">Carregando conta…</p>
            <mat-progress-bar mode="indeterminate" />
          }
        </div>
      }
    </div>
  `,
})
export class ContaDetalheDialogComponent implements OnInit {
  protected readonly ref = inject<MatDialogRef<ContaDetalheDialogComponent>>(MatDialogRef);
  private readonly dados = inject<{ id: number }>(MAT_DIALOG_DATA);
  private readonly api = inject(ContaApi);
  private readonly router = inject(Router);

  protected readonly brl = brl;
  protected readonly titulo = tituloConta;
  protected readonly label = METODO_LABEL;
  protected readonly icone = METODO_ICONE;

  protected readonly conta = signal<Conta | null>(null);
  protected readonly erro = signal(false);

  ngOnInit(): void {
    this.api.buscar(this.dados.id).subscribe({
      next: (c) => this.conta.set(c),
      error: () => this.erro.set(true),
    });
  }

  irParaPdv(c: Conta): void {
    this.ref.close();
    this.router.navigate(['/pdv/contas', c.id]);
  }

  protected quando(iso: string): string {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }
}
