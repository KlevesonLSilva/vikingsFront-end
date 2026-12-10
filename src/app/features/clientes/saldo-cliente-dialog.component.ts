import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ClienteApi } from '../../core/http/cadastros-api.service';
import { ContaApi } from '../../core/http/conta-api.service';
import { Cliente, MovimentoSaldo, TipoMovimentoSaldo } from '../../core/models/cadastros.model';
import { Conta, METODOS_CAIXA, METODO_ICONE, METODO_LABEL, MetodoCaixa } from '../../core/models/conta.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent, ConfirmDialogService, LancamentosItemComponent } from '../../shared/components';
import { MoedaInputDirective } from '../../shared/directives';
import { brl } from '../../shared/utils/format';

const TIPO_LABEL: Record<TipoMovimentoSaldo, string> = {
  RECARGA: 'Recarga',
  ESTORNO_RECARGA: 'Estorno de recarga',
  PAGAMENTO: 'Pagamento',
  ESTORNO_PAGAMENTO: 'Pagamento estornado',
};

/** Saldo (crédito pré-pago) do membro: recarga e extrato. Fecha devolvendo o cliente atualizado. */
@Component({
  selector: 'app-saldo-cliente-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatTooltipModule,
    ButtonComponent,
    LancamentosItemComponent,
    MoedaInputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex max-h-[85vh] flex-col">
      <header class="flex items-start justify-between gap-3 border-b border-surface-border p-5">
        <div class="min-w-0">
          <h2 class="truncate text-lg font-semibold text-zinc-50">Saldo de {{ cliente().nome }}</h2>
          <p class="text-sm text-zinc-400">Crédito pré-pago, usado como forma de pagamento nas contas dele.</p>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-xs text-zinc-400">Disponível</p>
          <p class="text-2xl font-bold tabular-nums" [class]="cliente().saldoConta > 0 ? 'text-emerald-300' : 'text-zinc-300'">
            {{ brl(cliente().saldoConta) }}
          </p>
        </div>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto p-5">
        @if (podeRecarregar()) {
          <section class="mb-6 rounded-lg border border-surface-border bg-surface p-4" aria-label="Adicionar crédito">
            <h3 class="mb-3 font-semibold text-zinc-50">Adicionar crédito</h3>
            <mat-form-field appearance="outline" floatLabel="always" class="w-full" subscriptSizing="dynamic">
              <mat-label>Valor da recarga</mat-label>
              <span matTextPrefix>R$&nbsp;</span>
              <input matInput appMoeda placeholder="0,00" [ngModel]="valor()" (ngModelChange)="valor.set($event)" cdkFocusInitial (keydown.enter)="recarregar()" />
            </mat-form-field>
            <div class="my-3 flex flex-wrap gap-2">
              @for (n of atalhos; track n) {
                <button type="button" class="rounded-full border border-surface-border px-3 py-1 text-sm text-zinc-200 hover:border-brand-400" (click)="valor.set(n)">
                  {{ brl(n) }}
                </button>
              }
            </div>
            <p class="mb-2 text-sm text-zinc-300">Recebido em</p>
            <div class="mb-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento da recarga">
              @for (m of metodos; track m) {
                <button type="button" role="radio" [attr.aria-checked]="metodo() === m"
                  class="flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-sm font-medium transition-colors"
                  [class]="metodo() === m ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
                  (click)="metodo.set(m)">
                  <mat-icon class="!h-5 !w-5 !text-[20px]">{{ icone[m] }}</mat-icon>{{ label[m] }}
                </button>
              }
            </div>
            <app-button icon="add_card" [fullWidth]="true" [loading]="salvando()" [disabled]="!podeSalvar()" (click)="recarregar()">
              Adicionar {{ brl(valor() ?? 0) }} ao saldo
            </app-button>
          </section>
        }

        <h3 class="mb-2 font-semibold text-zinc-50">Extrato</h3>
        @if (carregando()) {
          <mat-progress-bar mode="indeterminate" />
        }
        <ul class="divide-y divide-surface-border rounded-lg border border-surface-border">
          @for (m of movimentos(); track m.id) {
            <li class="text-sm">
             <div class="flex items-center gap-3 px-3 py-2.5">
              <mat-icon class="!h-5 !w-5 shrink-0 !text-[20px] text-zinc-400" aria-hidden="true">{{ icones[m.tipo] }}</mat-icon>
              <div class="min-w-0 flex-1">
                <p class="truncate text-zinc-100">
                  {{ tipos[m.tipo] }}{{ m.metodo ? ' · ' + label[m.metodo] : '' }}{{ m.contaDescricao ? ' · ' + m.contaDescricao : '' }}
                  @if (m.estornado) { <span class="ml-1 rounded bg-zinc-700 px-1.5 py-0.5 text-xs text-zinc-300">estornada</span> }
                </p>
                <p class="truncate text-xs text-zinc-500">{{ quando(m.dataMovimento) }} · {{ m.usuarioNome }}</p>
              </div>
              <div class="shrink-0 text-right">
                <p class="font-semibold tabular-nums" [class]="m.valor >= 0 ? 'text-emerald-300' : 'text-zinc-100'">
                  {{ m.valor >= 0 ? '+' : '−' }}{{ brl(abs(m.valor)) }}
                </p>
                <p class="text-xs tabular-nums text-zinc-500">saldo {{ brl(m.saldoApos) }}</p>
              </div>
              @if (gestor() && m.tipo === 'RECARGA' && !m.estornado) {
                <button type="button" class="rounded p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-300"
                  [attr.aria-label]="'Estornar recarga de ' + brl(m.valor)" matTooltip="Estornar recarga" (click)="estornar(m)">
                  <mat-icon class="!h-5 !w-5 !text-[20px]">undo</mat-icon>
                </button>
              }
              @if (m.contaId) {
                <button type="button" class="rounded p-1 text-zinc-400 hover:bg-brand-400/10 hover:text-brand-300"
                  [attr.aria-expanded]="aberto() === m.id" [attr.aria-label]="'Ver consumo da conta #' + m.contaId"
                  matTooltip="Ver o que foi consumido" (click)="alternar(m)">
                  <mat-icon class="!h-5 !w-5 !text-[20px]">{{ aberto() === m.id ? 'expand_less' : 'expand_more' }}</mat-icon>
                </button>
              }
             </div>
             @if (m.contaId && aberto() === m.id) {
               <div class="border-t border-surface-border bg-surface px-3 py-2.5">
                 @if (contas()[m.contaId]; as c) {
                   <p class="mb-1.5 text-xs text-zinc-400">
                     Conta #{{ c.id }}{{ c.identificacaoMesa ? ' · ' + c.identificacaoMesa : '' }}
                     · aberta {{ quando(c.dataAbertura) }}{{ c.dataFechamento ? ' · fechada ' + quando(c.dataFechamento) : '' }}
                   </p>
                   <ul class="space-y-1">
                     @for (i of c.itens; track i.id) {
                       <li class="text-zinc-200">
                         <div class="flex items-baseline gap-2">
                           <span class="w-8 shrink-0 tabular-nums text-zinc-400">{{ i.quantidade }}×</span>
                           <span class="min-w-0 flex-1 truncate">{{ i.produtoNome }}</span>
                           <span class="shrink-0 text-xs tabular-nums text-zinc-500">{{ brl(i.valorUnitario) }}</span>
                           <span class="w-20 shrink-0 text-right tabular-nums">{{ brl(i.subtotal) }}</span>
                         </div>
                         @if (i.lancamentos?.length) {
                           <app-lancamentos-item class="mb-1 ml-10 block" [lancamentos]="i.lancamentos!" [produtoNome]="i.produtoNome" />
                         }
                       </li>
                     } @empty {
                       <li class="text-zinc-500">Conta sem itens.</li>
                     }
                   </ul>
                   <div class="mt-2 flex justify-between border-t border-surface-border pt-2 font-semibold text-zinc-100">
                     <span>Total da conta</span><span class="tabular-nums">{{ brl(c.totalVenda) }}</span>
                   </div>
                   @for (p of c.pagamentos; track p.id) {
                     <div class="flex justify-between text-xs text-zinc-400">
                       <span>Pago em {{ label[p.metodo] }}</span><span class="tabular-nums">{{ brl(p.valorPago) }}</span>
                     </div>
                   }
                 } @else {
                   <mat-progress-bar mode="indeterminate" />
                 }
               </div>
             }
            </li>
          } @empty {
            @if (!carregando()) {
              <li class="px-3 py-8 text-center text-sm text-zinc-500">Nenhuma movimentação ainda.</li>
            }
          }
        </ul>
      </div>

      <footer class="flex justify-end border-t border-surface-border p-4">
        <app-button variant="secondary" (click)="fechar()">Fechar</app-button>
      </footer>
    </div>
  `,
})
export class SaldoClienteDialogComponent implements OnInit {
  private readonly ref = inject<MatDialogRef<SaldoClienteDialogComponent, Cliente>>(MatDialogRef);
  private readonly api = inject(ClienteApi);
  private readonly contaApi = inject(ContaApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly auth = inject(AuthService);

  protected readonly brl = brl;
  protected readonly abs = Math.abs;
  protected readonly metodos = METODOS_CAIXA;
  protected readonly label = METODO_LABEL;
  protected readonly icone = METODO_ICONE;
  protected readonly tipos = TIPO_LABEL;
  protected readonly icones: Record<TipoMovimentoSaldo, string> = {
    RECARGA: 'add_card',
    ESTORNO_RECARGA: 'undo',
    PAGAMENTO: 'receipt_long',
    ESTORNO_PAGAMENTO: 'replay',
  };
  protected readonly atalhos = [20, 50, 100, 200];

  protected readonly cliente = signal(inject<Cliente>(MAT_DIALOG_DATA));
  protected readonly movimentos = signal<MovimentoSaldo[]>([]);
  protected readonly carregando = signal(false);
  /** Movimento com o consumo expandido e as contas já buscadas (por id). */
  protected readonly aberto = signal<number | null>(null);
  protected readonly contas = signal<Record<number, Conta>>({});
  protected readonly salvando = signal(false);
  protected readonly valor = signal<number | null>(null);
  protected readonly metodo = signal<MetodoCaixa>('PIX');

  protected readonly podeRecarregar = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'));
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));
  protected readonly podeSalvar = computed(() => (this.valor() ?? 0) > 0 && !this.salvando());

  ngOnInit(): void {
    this.carregarExtrato();
  }

  recarregar(): void {
    if (!this.podeSalvar()) return;
    const valor = this.valor()!;
    const metodo = this.metodo();
    this.salvando.set(true);
    this.api.recarregar(this.cliente().id, { valor, metodo }).subscribe({
      next: (c) => {
        this.cliente.set(c);
        this.valor.set(null);
        this.salvando.set(false);
        this.toast.success(`${brl(valor)} adicionado no ${METODO_LABEL[metodo]}. Saldo: ${brl(c.saldoConta)}.`);
        this.carregarExtrato();
      },
      error: () => this.salvando.set(false),
    });
  }

  estornar(m: MovimentoSaldo): void {
    this.confirm
      .ask({
        titulo: 'Estornar recarga',
        mensagem: `Estornar a recarga de ${brl(m.valor)} (${m.metodo ? METODO_LABEL[m.metodo] : ''})? O valor sai do saldo e deve ser devolvido ao cliente.`,
        textoConfirmar: 'Estornar',
        perigo: true,
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.estornarRecarga(this.cliente().id, m.id).subscribe((c) => {
          this.cliente.set(c);
          this.toast.success('Recarga estornada.');
          this.carregarExtrato();
        });
      });
  }

  /** Abre/fecha o consumo da conta ligada ao movimento, buscando-a na primeira vez. */
  alternar(m: MovimentoSaldo): void {
    if (this.aberto() === m.id) {
      this.aberto.set(null);
      return;
    }
    this.aberto.set(m.id);
    const id = m.contaId!;
    if (this.contas()[id]) return;
    this.contaApi.buscar(id).subscribe({
      next: (c) => this.contas.update((map) => ({ ...map, [id]: c })),
      error: () => this.aberto.set(null),
    });
  }

  fechar(): void {
    this.ref.close(this.cliente());
  }

  protected quando(iso: string): string {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  private carregarExtrato(): void {
    this.carregando.set(true);
    this.api.extrato(this.cliente().id).subscribe({
      next: (l) => {
        this.movimentos.set(l);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }
}
