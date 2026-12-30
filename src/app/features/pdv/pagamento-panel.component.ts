import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { Conta, METODOS_CAIXA, METODO_ICONE, METODO_LABEL, MetodoPagamento } from '../../core/models/conta.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent, ConfirmDialogService, QuantityStepperComponent } from '../../shared/components';
import { MoedaInputDirective } from '../../shared/directives';
import { brl } from '../../shared/utils/format';
import { PdvStore } from './pdv.store';

const arred = (v: number) => Math.round(v * 100) / 100;

/** Como o valor deste pagamento e definido. */
type ModoValor = 'restante' | 'dividir' | 'valor';

/** Recebimento de uma conta FECHADA: pagamentos parciais, divisao e troco. */
@Component({
  selector: 'app-pagamento-panel',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatTooltipModule, ButtonComponent, QuantityStepperComponent, MoedaInputDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="rounded-xl border border-surface-border bg-surface p-5" aria-label="Pagamento">
      <h2 class="mb-4 text-lg font-semibold text-zinc-50">Pagamento</h2>

      <dl class="mb-4 grid grid-cols-3 gap-2 text-center">
        <div class="rounded-lg bg-surface-base p-3"><dt class="text-xs text-zinc-400">Total</dt><dd class="text-lg font-bold text-zinc-50">{{ brl(conta().totalVenda) }}</dd></div>
        <div class="rounded-lg bg-surface-base p-3"><dt class="text-xs text-zinc-400">Pago</dt><dd class="text-lg font-bold text-emerald-300">{{ brl(conta().totalPago) }}</dd></div>
        <div class="rounded-lg bg-brand-400/15 p-3"><dt class="text-xs text-brand-300">Restante</dt><dd class="text-lg font-bold text-brand-300">{{ brl(conta().saldoRestante) }}</dd></div>
      </dl>

      @if (conta().pagamentos.length) {
        <ul class="mb-4 divide-y divide-surface-border rounded-lg border border-surface-border text-sm">
          @for (p of conta().pagamentos; track p.id) {
            <li class="flex items-center gap-2 px-3 py-2">
              <mat-icon class="!h-5 !w-5 !text-[20px] text-zinc-400">{{ icone[p.metodo] }}</mat-icon>
              <span class="flex-1 text-zinc-200">{{ label[p.metodo] }} · {{ hora(p.dataPagamento) }}</span>
              <span class="font-semibold text-zinc-50">{{ brl(p.valorPago) }}</span>
              @if (gestor()) {
                <button type="button" class="rounded p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-300"
                  [attr.aria-label]="'Estornar pagamento de ' + brl(p.valorPago)" matTooltip="Estornar" (click)="estornar(p.id, p.valorPago)">
                  <mat-icon class="!h-5 !w-5 !text-[20px]">undo</mat-icon>
                </button>
              }
            </li>
          }
        </ul>
      }

      @if (conta().status === 'FECHADA') {
        <p class="mb-2 text-sm text-zinc-300">Forma de pagamento</p>
        <div class="mb-4 grid gap-2" [class.grid-cols-2]="metodos().length === 4" [class.grid-cols-3]="metodos().length !== 4"
          role="radiogroup" aria-label="Forma de pagamento">
          @for (m of metodos(); track m) {
            <button type="button" role="radio" [attr.aria-checked]="metodo() === m" [disabled]="m === 'SALDO' && saldoCliente() <= 0"
              class="flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              [class]="metodo() === m ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
              (click)="metodo.set(m)">
              <mat-icon>{{ icone[m] }}</mat-icon>{{ label[m] }}
              @if (m === 'SALDO') {
                <span class="text-xs font-normal" [class]="metodo() === m ? 'text-zinc-900' : 'text-emerald-300'">{{ brl(saldoCliente()) }}</span>
              }
            </button>
          }
        </div>

        <p class="mb-2 text-sm text-zinc-300">Valor a receber</p>
        <div class="mb-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Valor a receber">
          @for (m of modos; track m.id) {
            <button type="button" role="radio" [attr.aria-checked]="modo() === m.id"
              class="flex h-12 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-medium transition-colors"
              [class]="modo() === m.id ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
              (click)="escolherModo(m.id)">
              <mat-icon class="!h-5 !w-5 !text-[20px]">{{ m.icone }}</mat-icon>{{ m.label }}
            </button>
          }
        </div>

        @switch (modo()) {
          @case ('dividir') {
            <div class="mb-3 flex items-center justify-between gap-3 rounded-lg bg-surface-base px-3 py-2">
              <span class="text-sm text-zinc-300">Dividir igualmente entre</span>
              <app-quantity-stepper [value]="pessoas()" (valueChange)="pessoas.set($event)" [min]="2" [max]="30" label="Pessoas" />
            </div>
            <p class="mb-3 text-sm text-zinc-400">{{ pessoas() }} pessoas · <strong class="text-zinc-100">{{ brl(valorEfetivo()) }}</strong> por pessoa</p>
          }
          @case ('valor') {
            <mat-form-field appearance="outline" floatLabel="always" class="w-full">
              <mat-label>Valor pago pelo cliente</mat-label>
              <span matTextPrefix>R$&nbsp;</span>
              <input #campoValor matInput appMoeda placeholder="0,00" [ngModel]="valorDigitado()" (ngModelChange)="valorDigitado.set($event)" (keydown.enter)="pagar()" />
              @if (excede()) {
                <mat-hint class="!text-red-300">Maior que {{ usandoSaldo() ? 'o saldo disponível' : 'o restante' }} ({{ brl(limite()) }})</mat-hint>
              } @else {
                <mat-hint>Até {{ brl(limite()) }} ({{ usandoSaldo() ? 'saldo disponível' : 'restante' }})</mat-hint>
              }
            </mat-form-field>
          }
          @default {
            @if (saldoNaoCobre()) {
              <p class="mb-3 text-sm text-zinc-400">
                Usa todo o saldo: <strong class="text-zinc-100">{{ brl(limite()) }}</strong>.
                Os {{ brl(conta().saldoRestante - limite()) }} restantes ficam para outra forma de pagamento.
              </p>
            } @else {
              <p class="mb-3 text-sm text-zinc-400">Recebe todo o restante: <strong class="text-zinc-100">{{ brl(conta().saldoRestante) }}</strong></p>
            }
          }
        }
        @if (excede() && modo() === 'dividir') {
          <p class="mb-3 text-sm text-red-300">Saldo insuficiente para essa parte ({{ brl(limite()) }} disponível).</p>
        }

        @if (metodo() === 'DINHEIRO') {
          <mat-form-field appearance="outline" floatLabel="always" class="w-full">
            <mat-label>Valor recebido em dinheiro</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput appMoeda placeholder="0,00" [ngModel]="recebido()" (ngModelChange)="recebido.set($event)" />
          </mat-form-field>
          <div class="-mt-2 mb-3 flex flex-wrap gap-2">
            @for (n of notas; track n) {
              <button type="button" class="rounded-full border border-surface-border px-3 py-1 text-sm text-zinc-200 hover:border-brand-400" (click)="recebido.set(n)">
                {{ brl(n) }}
              </button>
            }
          </div>
          @if (troco() !== null) {
            <p class="mb-4 rounded-lg px-3 py-2 text-center font-semibold" [class]="troco()! >= 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'">
              {{ troco()! >= 0 ? 'Troco: ' + brl(troco()) : 'Faltam ' + brl(-troco()!) }}
            </p>
          }
        }

        @if (metodo() === 'VISITANTE') {
          <p class="mb-3 rounded-lg border border-brand-400/40 bg-brand-400/10 px-3 py-2 text-sm text-brand-200">
            Cortesia: ninguém paga esse valor. Ele não conta como venda; o custo dos itens entra no relatório como despesa com visitantes.
          </p>
        }

        <app-button size="lg" icon="check_circle" [fullWidth]="true" [loading]="salvando()" [disabled]="!podePagar()" (click)="pagar()">
          {{ metodo() === 'VISITANTE' ? 'Fechar como visitante' : 'Registrar' }} {{ brl(valorEfetivo()) }}
        </app-button>

        <!-- Conta avulsa reabre só sem pagamentos; conta de membro pode reabrir com pagamento parcial -->
        @if (!conta().pagamentos.length) {
          <app-button class="mt-2" variant="ghost" icon="lock_open" [fullWidth]="true" (click)="reabrir.emit()">Reabrir conta para consumo</app-button>
        } @else if (conta().tipo === 'MEMBRO') {
          <app-button class="mt-2" variant="secondary" icon="lock_open" [fullWidth]="true" (click)="reabrir.emit()">
            Reabrir conta · restante de {{ brl(conta().saldoRestante) }} fica em aberto
          </app-button>
        }
      } @else if (conta().status === 'PAGA') {
        <div class="flex flex-col items-center gap-2 rounded-lg bg-emerald-500/10 p-6 text-center text-emerald-300">
          <mat-icon class="!h-12 !w-12 !text-[48px]">task_alt</mat-icon>
          <p class="text-lg font-semibold">Conta paga</p>
        </div>
      }
    </section>
  `,
})
export class PagamentoPanelComponent {
  private readonly store = inject(PdvStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly auth = inject(AuthService);

  readonly conta = input.required<Conta>();
  readonly reabrir = output<void>();
  readonly quitada = output<void>();

  protected readonly brl = brl;
  /** Saldo (crédito pré-pago) só aparece em conta de membro. */
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));
  /** Visitante (cortesia) só aparece para gerente e administrador. */
  protected readonly metodos = computed<MetodoPagamento[]>(() => [
    ...METODOS_CAIXA,
    ...(this.conta().tipo === 'MEMBRO' ? (['SALDO'] as const) : []),
    ...(this.gestor() ? (['VISITANTE'] as const) : []),
  ]);
  protected readonly label = METODO_LABEL;
  protected readonly icone = METODO_ICONE;
  protected readonly notas = [20, 50, 100, 200];

  protected readonly modos: { id: ModoValor; label: string; icone: string }[] = [
    { id: 'restante', label: 'Restante', icone: 'done_all' },
    { id: 'dividir', label: 'Dividir igualmente', icone: 'groups' },
    { id: 'valor', label: 'Outro valor', icone: 'edit' },
  ];

  protected readonly metodo = signal<MetodoPagamento>('PIX');
  protected readonly modo = signal<ModoValor>('restante');
  /** Valor digitado em "Outro valor" (máscara de moeda). */
  protected readonly valorDigitado = signal<number | null>(null);
  protected readonly recebido = signal<number | null>(null);
  protected readonly pessoas = signal(2);
  protected readonly salvando = signal(false);

  private readonly campoValor = viewChild<ElementRef<HTMLInputElement>>('campoValor');

  protected readonly saldoCliente = computed(() => this.conta().clienteSaldo ?? 0);
  protected readonly usandoSaldo = computed(() => this.metodo() === 'SALDO');
  /** Máximo deste pagamento: o restante da conta (ou o saldo do cliente, se menor, ao pagar com saldo). */
  protected readonly limite = computed(() =>
    this.usandoSaldo() ? Math.min(this.conta().saldoRestante, this.saldoCliente()) : this.conta().saldoRestante,
  );
  protected readonly saldoNaoCobre = computed(() => this.usandoSaldo() && this.saldoCliente() < this.conta().saldoRestante);

  protected readonly valorEfetivo = computed(() => {
    const restante = this.conta().saldoRestante;
    switch (this.modo()) {
      case 'dividir':
        return Math.min(restante, arred(Math.ceil((restante / this.pessoas()) * 100) / 100));
      case 'valor':
        return this.valorDigitado() ?? 0;
      default:
        return this.limite();
    }
  });

  protected readonly excede = computed(() => this.valorEfetivo() > this.limite() + 0.0001);
  protected readonly troco = computed(() => {
    const r = this.recebido();
    return r === null || r === undefined || Number.isNaN(r) ? null : arred(r - this.valorEfetivo());
  });
  protected readonly podePagar = computed(
    () =>
      this.valorEfetivo() > 0 &&
      !this.excede() &&
      !this.salvando() &&
      (this.metodo() !== 'DINHEIRO' || this.troco() === null || this.troco()! >= 0),
  );

  escolherModo(m: ModoValor): void {
    this.modo.set(m);
    if (m === 'valor') {
      this.valorDigitado.set(null);
      setTimeout(() => this.campoValor()?.nativeElement.focus());
    }
  }

  pagar(): void {
    if (!this.podePagar()) return;
    this.salvando.set(true);
    const valor = this.valorEfetivo();
    const metodo = this.metodo();
    const troco = metodo === 'DINHEIRO' ? this.troco() : null;
    this.store.pagar(valor, metodo).subscribe({
      next: (c) => {
        this.salvando.set(false);
        this.valorDigitado.set(null);
        this.recebido.set(null);
        // saldo do cliente acabou e ainda falta pagar: volta para uma forma de caixa
        if (metodo === 'SALDO' && (c.clienteSaldo ?? 0) <= 0) this.metodo.set('PIX');
        // divisao: o proximo pagamento divide o novo restante entre quem ainda falta pagar
        if (this.modo() === 'dividir') {
          if (this.pessoas() > 2) this.pessoas.update((p) => p - 1);
          else this.modo.set('restante');
        }
        // outro valor: campo limpo e com foco para o pagamento da proxima pessoa
        if (this.modo() === 'valor' && c.status !== 'PAGA') setTimeout(() => this.campoValor()?.nativeElement.focus());
        const msgTroco = troco
          ? ` Troco: ${brl(troco)}.`
          : metodo === 'SALDO'
            ? ` Saldo do cliente: ${brl(c.clienteSaldo)}.`
            : '';
        if (c.status === 'PAGA') {
          this.toast.success(`Conta quitada!${msgTroco}`);
          this.quitada.emit();
        } else {
          this.toast.success(`${brl(valor)} ${metodo === 'VISITANTE' ? 'lançado como visitante' : 'recebido'}. Restam ${brl(c.saldoRestante)}.${msgTroco}`);
        }
      },
      error: () => this.salvando.set(false),
    });
  }

  estornar(id: number, valor: number): void {
    this.confirm
      .ask({ titulo: 'Estornar pagamento', mensagem: `Estornar o pagamento de ${brl(valor)}?`, textoConfirmar: 'Estornar', perigo: true })
      .subscribe((ok) => ok && this.store.estornarPagamento(id).subscribe(() => this.toast.success('Pagamento estornado.')));
  }

  protected hora(iso: string): string {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
}
