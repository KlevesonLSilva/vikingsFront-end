import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ItemConta, tituloConta } from '../../core/models/conta.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  BadgeComponent,
  ButtonComponent,
  ConfirmDialogService,
  LancamentosItemComponent,
} from '../../shared/components';
import { brl } from '../../shared/utils/format';
import { CatalogoProdutosComponent } from './catalogo-produtos.component';
import { PagamentoPanelComponent } from './pagamento-panel.component';
import { PdvStore } from './pdv.store';
import { RemocaoItem, RemoverItemDialogComponent } from './remover-item-dialog.component';

@Component({
  selector: 'app-pdv-conta',
  standalone: true,
  imports: [
    RouterLink,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    BadgeComponent,
    ButtonComponent,
    LancamentosItemComponent,
    PagamentoPanelComponent,
    CatalogoProdutosComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (conta(); as c) {
      <!-- Cabecalho -->
      <header class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-3">
          <a routerLink="/pdv" class="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-border text-zinc-300 hover:bg-white/5" aria-label="Voltar às mesas">
            <mat-icon>arrow_back</mat-icon>
          </a>
          <div>
            <h1 class="flex items-center gap-2 text-2xl font-bold text-zinc-50">
              {{ titulo() }}
              <app-badge [tone]="c.status === 'ABERTA' ? 'success' : c.status === 'FECHADA' ? 'info' : 'neutral'">
                {{ c.status === 'ABERTA' ? 'Aberta' : c.status === 'FECHADA' ? 'Fechada' : 'Paga' }}
              </app-badge>
            </h1>
            <p class="text-sm text-zinc-400">
              {{ c.tipo === 'MEMBRO' ? 'Conta de membro' : 'Conta avulsa' }} · aberta por {{ c.abertaPorNome }} às {{ hora(c.dataAbertura) }}
            </p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          @if (c.status === 'ABERTA' && c.itens.length === 0) {
            <app-button variant="secondary" icon="close" (click)="cancelar()">Cancelar conta</app-button>
          }
          @if (c.status === 'ABERTA' && podeFechar()) {
            <app-button size="lg" icon="receipt_long" [disabled]="store.ocupado()" (click)="fechar()">Fechar conta</app-button>
          }
        </div>
      </header>

      @if (store.ocupado()) {
        <mat-progress-bar mode="indeterminate" class="mb-2" />
      }

      <div class="grid gap-4 lg:grid-cols-[1fr_400px]">
        <!-- Coluna esquerda: catalogo (aberta) ou pagamento (fechada/paga) -->
        <div class="min-w-0">
          @if (c.status === 'ABERTA') {
            <app-catalogo-produtos [produtos]="store.produtos()" (selecionar)="store.adicionar($event.produto, $event.quantidade)" />
          } @else if (podeFechar()) {
            <app-pagamento-panel [conta]="c" (reabrir)="reabrir()" (quitada)="aoQuitar()" />
          } @else {
            <div class="flex flex-col items-center gap-3 rounded-xl border border-surface-border bg-surface p-10 text-center text-zinc-300">
              <mat-icon class="!h-12 !w-12 !text-[48px] text-sky-300">hourglass_top</mat-icon>
              <p>{{ c.status === 'PAGA' ? 'Conta paga.' : 'Conta fechada — aguardando pagamento no caixa.' }}</p>
            </div>
          }
        </div>

        <!-- Coluna direita: comanda -->
        <aside #comanda class="lg:sticky lg:top-20 lg:self-start" aria-label="Comanda">
          <section class="flex max-h-[calc(100vh-7rem)] flex-col rounded-xl border border-surface-border bg-surface">
            <div class="flex items-center justify-between border-b border-surface-border px-4 py-3">
              <h2 class="font-semibold text-zinc-50">Comanda</h2>
              <span class="text-sm text-zinc-400">{{ c.quantidadeItens }} item(ns)</span>
            </div>

            <ul class="flex-1 divide-y divide-surface-border overflow-y-auto">
              @for (i of c.itens; track i.id) {
                <li class="px-4 py-3">
                 <div class="flex items-center gap-2">
                  @if (i.lancamentos?.length) {
                    <button type="button" class="min-w-0 flex-1 rounded text-left hover:bg-white/5"
                      [attr.aria-expanded]="historico() === i.id" [attr.aria-label]="'Ver horários de ' + i.produtoNome"
                      matTooltip="Ver horários dos lançamentos" (click)="historico.set(historico() === i.id ? null : i.id)">
                      <p class="truncate font-medium text-zinc-100">
                        <span class="text-brand-300">{{ i.quantidade }}×</span> {{ i.produtoNome }}
                      </p>
                      <p class="flex items-center text-xs text-zinc-500">
                        {{ brl(i.valorUnitario) }} cada
                        <mat-icon class="!h-4 !w-4 !text-[16px]" aria-hidden="true">{{ historico() === i.id ? 'expand_less' : 'schedule' }}</mat-icon>
                      </p>
                    </button>
                  } @else {
                    <div class="min-w-0 flex-1">
                      <p class="truncate font-medium text-zinc-100">
                        <span class="text-brand-300">{{ i.quantidade }}×</span> {{ i.produtoNome }}
                      </p>
                      <p class="text-xs text-zinc-500">{{ brl(i.valorUnitario) }} cada</p>
                    </div>
                  }
                  <span class="font-semibold text-zinc-50">{{ brl(i.subtotal) }}</span>
                  @if (c.status === 'ABERTA') {
                    <button type="button" class="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/5"
                      [attr.aria-label]="'Mais um ' + i.produtoNome" matTooltip="+1" (click)="maisUm(i)">
                      <mat-icon>add</mat-icon>
                    </button>
                    <button type="button" class="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-300"
                      [attr.aria-label]="'Remover ' + i.produtoNome" matTooltip="Remover" (click)="remover(i)">
                      <mat-icon>delete</mat-icon>
                    </button>
                  }
                 </div>
                 @if (historico() === i.id && i.lancamentos?.length) {
                   <app-lancamentos-item class="mt-2 block" [lancamentos]="i.lancamentos!" [produtoNome]="i.produtoNome" />
                 }
                </li>
              } @empty {
                <li class="px-4 py-10 text-center text-sm text-zinc-500">Toque em um produto para adicioná-lo.</li>
              }
            </ul>

            <div class="border-t border-surface-border px-4 py-4">
              @if (c.totalCusto !== null && c.totalVenda > 0) {
                <p class="mb-1 flex justify-between text-xs text-zinc-500"><span>Custo</span><span>{{ brl(c.totalCusto) }}</span></p>
              }
              @if (c.totalPago > 0 && c.status === 'ABERTA') {
                <!-- conta de membro reaberta com pagamento parcial -->
                <p class="flex justify-between text-sm text-zinc-400"><span>Total consumido</span><span class="tabular-nums">{{ brl(c.totalVenda) }}</span></p>
                <p class="mb-1 flex justify-between text-sm text-emerald-300"><span>Já pago</span><span class="tabular-nums">−{{ brl(c.totalPago) }}</span></p>
                <p class="flex items-end justify-between">
                  <span class="text-zinc-400">Restante</span>
                  <span class="text-3xl font-bold text-brand-300">{{ brl(c.saldoRestante) }}</span>
                </p>
              } @else {
                <p class="flex items-end justify-between">
                  <span class="text-zinc-400">Total</span>
                  <span class="text-3xl font-bold text-brand-300">{{ brl(c.totalVenda) }}</span>
                </p>
              }
              @if (c.status === 'ABERTA' && !podeFechar()) {
                <p class="mt-2 text-xs text-zinc-500">Para fechar a conta, chame o caixa.</p>
              }
            </div>
          </section>
        </aside>
      </div>

      <!-- Barra fixa no celular -->
      @if (c.status === 'ABERTA') {
        <div class="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between border-t border-surface-border bg-surface-base/95 px-4 py-3 backdrop-blur lg:hidden">
          <span class="text-sm text-zinc-400">{{ c.quantidadeItens }} item(ns) · <strong class="text-lg text-brand-300">{{ brl(c.totalVenda) }}</strong></span>
          <app-button variant="secondary" size="sm" icon="receipt" (click)="verComanda()">Ver comanda</app-button>
        </div>
        <div class="h-16 lg:hidden"></div>
      }
    } @else {
      <mat-progress-bar mode="indeterminate" />
    }
  `,
})
export class PdvContaComponent implements OnDestroy {
  protected readonly store = inject(PdvStore);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** :id da rota (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly brl = brl;

  private readonly comandaRef = viewChild<ElementRef<HTMLElement>>('comanda');

  protected readonly conta = this.store.conta;
  /** Item da comanda com o histórico de horários aberto. */
  protected readonly historico = signal<number | null>(null);
  protected readonly titulo = computed(() => {
    const c = this.conta();
    return c ? tituloConta(c) : '';
  });
  protected readonly podeFechar = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'));

  constructor() {
    this.store.carregarProdutos();
    // Recarrega quando o :id muda; untracked evita depender dos signals que carregarConta altera
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.store.carregarConta(id));
    });
  }

  ngOnDestroy(): void {
    this.store.sairDaConta();
  }

  maisUm(i: ItemConta): void {
    const p = this.store.produtos().find((x) => x.id === i.produtoId);
    if (p) this.store.adicionar(p, 1);
  }

  remover(i: ItemConta): void {
    this.dialog
      .open<RemoverItemDialogComponent, ItemConta, RemocaoItem>(RemoverItemDialogComponent, {
        data: i,
        width: '480px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .subscribe((r) => {
        if (!r) return;
        this.store.removerItem(i.id, r.devolverAoEstoque, r.quantidade, r.motivo).subscribe(() =>
          this.toast.success(
            r.devolverAoEstoque
              ? `${r.quantidade}× ${i.produtoNome} estornado (insumos devolvidos ao estoque).`
              : `${r.quantidade}× ${i.produtoNome} removido e registrado como perda.`,
          ),
        );
      });
  }

  fechar(): void {
    const c = this.conta()!;
    this.confirm
      .ask({
        titulo: 'Fechar conta',
        mensagem:
          c.totalPago > 0
            ? `Fechar ${tituloConta(c)}? Total ${brl(c.totalVenda)}, já pago ${brl(c.totalPago)}: restam ${brl(c.saldoRestante)} a receber.`
            : `Fechar ${tituloConta(c)} com total de ${brl(c.totalVenda)}? Não será possível adicionar itens depois (a menos que seja reaberta).`,
        textoConfirmar: 'Fechar conta',
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.store.fechar().subscribe((f) => {
          if (f.status === 'PAGA') {
            this.toast.info('Conta sem consumo encerrada.');
            this.router.navigate(['/pdv']);
          } else {
            this.toast.success('Conta fechada. Registre o pagamento.');
          }
        });
      });
  }

  reabrir(): void {
    this.store.reabrir().subscribe(() => this.toast.info('Conta reaberta para consumo.'));
  }

  aoQuitar(): void {
    setTimeout(() => this.router.navigate(['/pdv']), 1200);
  }

  cancelar(): void {
    const c = this.conta()!;
    this.confirm
      .ask({ titulo: 'Cancelar conta', mensagem: `Cancelar ${tituloConta(c)}? A conta será excluída.`, textoConfirmar: 'Cancelar conta', perigo: true })
      .subscribe((ok) => {
        if (!ok) return;
        this.store.cancelar(c).subscribe(() => {
          this.toast.success('Conta cancelada.');
          this.router.navigate(['/pdv']);
        });
      });
  }

  verComanda(): void {
    this.comandaRef()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected hora(iso: string): string {
    return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }
}
