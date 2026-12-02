import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { Conta, METODO_ICONE, METODO_LABEL, MetodoPagamento } from '../../core/models/conta.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent, ConfirmDialogService, QuantityStepperComponent } from '../../shared/components';
import { brl } from '../../shared/utils/format';
import { PdvStore } from './pdv.store';

const arred = (v: number) => Math.round(v * 100) / 100;

/** Recebimento de uma conta FECHADA: pagamentos parciais, divisao e troco. */
@Component({
  selector: 'app-pagamento-panel',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatTooltipModule, ButtonComponent, QuantityStepperComponent],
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
        <div class="mb-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento">
          @for (m of metodos; track m) {
            <button type="button" role="radio" [attr.aria-checked]="metodo() === m"
              class="flex h-16 flex-col items-center justify-center gap-1 rounded-lg border font-medium transition-colors"
              [class]="metodo() === m ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
              (click)="metodo.set(m)">
              <mat-icon>{{ icone[m] }}</mat-icon>{{ label[m] }}
            </button>
          }
        </div>

        <div class="mb-3 flex items-center justify-between gap-3">
          <span class="text-sm text-zinc-300">Dividir entre</span>
          <app-quantity-stepper [value]="pessoas()" (valueChange)="dividir($event)" [min]="1" [max]="30" label="Pessoas" />
        </div>

        <mat-form-field appearance="outline" class="w-full">
          <mat-label>Valor deste pagamento</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" min="0.01" step="0.01" [max]="conta().saldoRestante"
            [ngModel]="valor() ?? valorEfetivo().toFixed(2)" (ngModelChange)="valor.set($event)" />
          @if (excede()) {
            <mat-hint class="!text-red-300">Maior que o restante</mat-hint>
          }
        </mat-form-field>

        @if (metodo() === 'DINHEIRO') {
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Valor recebido em dinheiro</mat-label>
            <span matTextPrefix>R$&nbsp;</span>
            <input matInput type="number" min="0" step="0.01" [ngModel]="recebido()" (ngModelChange)="recebido.set($event)" />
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

        <app-button size="lg" icon="check_circle" [fullWidth]="true" [loading]="salvando()" [disabled]="!podePagar()" (click)="pagar()">
          Registrar {{ brl(valorEfetivo()) }}
        </app-button>

        @if (!conta().pagamentos.length) {
          <app-button class="mt-2" variant="ghost" icon="lock_open" [fullWidth]="true" (click)="reabrir.emit()">Reabrir conta para consumo</app-button>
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
  protected readonly metodos: MetodoPagamento[] = ['PIX', 'CARTAO', 'DINHEIRO'];
  protected readonly label = METODO_LABEL;
  protected readonly icone = METODO_ICONE;
  protected readonly notas = [20, 50, 100, 200];
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));

  protected readonly metodo = signal<MetodoPagamento>('PIX');
  /** null = usa o restante (ou a divisao) como padrao. */
  protected readonly valor = signal<number | null>(null);
  protected readonly recebido = signal<number | null>(null);
  protected readonly pessoas = signal(1);
  protected readonly salvando = signal(false);

  protected readonly valorEfetivo = computed(() => {
    const v = this.valor();
    if (v !== null && v !== undefined && !Number.isNaN(v)) return arred(v);
    const restante = this.conta().saldoRestante;
    return this.pessoas() > 1 ? Math.min(restante, arred(Math.ceil((restante / this.pessoas()) * 100) / 100)) : restante;
  });

  protected readonly excede = computed(() => this.valorEfetivo() > this.conta().saldoRestante + 0.0001);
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

  dividir(n: number): void {
    this.pessoas.set(n);
    this.valor.set(null);
  }

  pagar(): void {
    if (!this.podePagar()) return;
    this.salvando.set(true);
    const valor = this.valorEfetivo();
    const troco = this.metodo() === 'DINHEIRO' ? this.troco() : null;
    this.store.pagar(valor, this.metodo()).subscribe({
      next: (c) => {
        this.salvando.set(false);
        this.valor.set(null);
        this.recebido.set(null);
        if (this.pessoas() > 1) this.pessoas.update((p) => Math.max(1, p - 1));
        const msgTroco = troco ? ` Troco: ${brl(troco)}.` : '';
        if (c.status === 'PAGA') {
          this.toast.success(`Conta quitada!${msgTroco}`);
          this.quitada.emit();
        } else {
          this.toast.success(`${brl(valor)} recebido. Restam ${brl(c.saldoRestante)}.${msgTroco}`);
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
