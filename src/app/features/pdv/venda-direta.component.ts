import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { EstoqueAlertaService } from '../../core/estoque/estoque-alerta.service';
import { ClienteApi } from '../../core/http/cadastros-api.service';
import { ContaApi } from '../../core/http/conta-api.service';
import { Cliente, Produto, UNIDADE_SIGLA, UnidadeMedida } from '../../core/models/cadastros.model';
import { METODO_ICONE, METODO_LABEL, MetodoPagamento } from '../../core/models/conta.model';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent } from '../../shared/components';
import { MoedaInputDirective } from '../../shared/directives';
import { brl, qtd } from '../../shared/utils/format';
import { CatalogoProdutosComponent, SelecaoProduto } from './catalogo-produtos.component';
import { PdvStore } from './pdv.store';

interface LinhaCarrinho {
  produto: Produto;
  quantidade: number;
}

const arred = (v: number) => Math.round(v * 100) / 100;

/**
 * Venda direta (balcao): o cliente pega o item e paga na hora, sem abrir comanda.
 * O carrinho fica so na tela; ao finalizar, o backend baixa o estoque, fecha e recebe
 * numa unica transacao (nada fica pendente nas abas do PDV).
 */
@Component({
  selector: 'app-venda-direta',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    ButtonComponent,
    CatalogoProdutosComponent,
    MoedaInputDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="mb-4 flex items-center gap-3">
      <a routerLink="/pdv" class="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-border text-zinc-300 hover:bg-white/5" aria-label="Voltar ao PDV">
        <mat-icon>arrow_back</mat-icon>
      </a>
      <div>
        <h1 class="text-2xl font-bold text-zinc-50">Venda direta</h1>
        <p class="text-sm text-zinc-400">Cliente pega no balcão e paga na hora, sem abrir comanda.</p>
      </div>
    </header>

    <div class="grid gap-4 lg:grid-cols-[1fr_400px]">
      <app-catalogo-produtos [produtos]="store.produtos()" [reservado]="reservado()" (selecionar)="adicionar($event)" />

      <aside class="lg:sticky lg:top-20 lg:self-start" aria-label="Carrinho e pagamento">
        <section class="flex max-h-[calc(100vh-7rem)] flex-col rounded-xl border border-surface-border bg-surface">
          <div class="flex items-center justify-between border-b border-surface-border px-4 py-3">
            <h2 class="font-semibold text-zinc-50">Carrinho <span class="text-sm font-normal text-zinc-400">· {{ itens() }} item(ns)</span></h2>
            @if (carrinho().length) {
              <button type="button" class="text-sm text-zinc-400 hover:text-zinc-100" (click)="limpar()">Limpar</button>
            }
          </div>

          <ul class="min-h-0 flex-1 divide-y divide-surface-border overflow-y-auto">
            @for (l of carrinho(); track l.produto.id) {
              <li class="flex items-center gap-2 px-4 py-2.5">
                <div class="min-w-0 flex-1">
                  <p class="truncate font-medium text-zinc-100">{{ l.produto.nome }}</p>
                  <p class="text-xs text-zinc-500">{{ brl(l.produto.precoVendaAtual) }} cada</p>
                </div>
                <div class="flex items-center rounded-lg border border-surface-border">
                  <button type="button" class="flex h-9 w-9 items-center justify-center text-zinc-300 hover:bg-white/5"
                    [attr.aria-label]="'Menos um ' + l.produto.nome" (click)="alterar(l, -1)">
                    <mat-icon class="!h-5 !w-5 !text-[20px]">{{ l.quantidade === 1 ? 'delete' : 'remove' }}</mat-icon>
                  </button>
                  <span class="min-w-8 text-center font-bold tabular-nums text-zinc-50" aria-live="polite">{{ l.quantidade }}</span>
                  <button type="button" class="flex h-9 w-9 items-center justify-center text-zinc-300 hover:bg-white/5"
                    [attr.aria-label]="'Mais um ' + l.produto.nome" (click)="alterar(l, 1)">
                    <mat-icon class="!h-5 !w-5 !text-[20px]">add</mat-icon>
                  </button>
                </div>
                <span class="w-20 text-right font-semibold tabular-nums text-zinc-50">{{ brl(l.produto.precoVendaAtual * l.quantidade) }}</span>
              </li>
            } @empty {
              <li class="px-4 py-10 text-center text-sm text-zinc-500">Toque nos produtos para adicionar.</li>
            }
          </ul>

          <div class="border-t border-surface-border px-4 py-4">
            <p class="mb-3 flex items-end justify-between">
              <span class="text-zinc-400">Total</span>
              <span class="text-3xl font-bold text-brand-300">{{ brl(total()) }}</span>
            </p>

            <div class="mb-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Forma de pagamento">
              @for (m of metodos; track m) {
                <button type="button" role="radio" [attr.aria-checked]="metodo() === m"
                  class="flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border text-sm font-medium transition-colors"
                  [class]="metodo() === m ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
                  (click)="metodo.set(m)">
                  <mat-icon class="!h-5 !w-5 !text-[20px]">{{ icone[m] }}</mat-icon>{{ label[m] }}
                </button>
              }
            </div>

            @if (metodo() === 'SALDO') {
              <mat-form-field appearance="outline" class="w-full" subscriptSizing="dynamic">
                <mat-label>Cliente membro</mat-label>
                <mat-select [value]="clienteId()" (valueChange)="clienteId.set($event)">
                  @for (c of clientesComSaldo(); track c.id) {
                    <mat-option [value]="c.id" [disabled]="c.saldoConta < total()">
                      {{ c.nome }} · {{ brl(c.saldoConta) }}{{ c.saldoConta < total() ? ' (insuficiente)' : '' }}
                    </mat-option>
                  } @empty {
                    <mat-option [disabled]="true">Nenhum membro com saldo</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              @if (clienteEscolhido(); as c) {
                <p class="mb-3 mt-2 text-sm text-zinc-400">
                  Saldo de {{ c.nome }} depois da venda: <strong class="text-emerald-300">{{ brl(c.saldoConta - total()) }}</strong>
                </p>
              } @else {
                <p class="mb-3 mt-2 text-sm text-zinc-500">Escolha o membro que vai pagar com o crédito.</p>
              }
            }

            @if (metodo() === 'DINHEIRO') {
              <mat-form-field appearance="outline" floatLabel="always" class="w-full" subscriptSizing="dynamic">
                <mat-label>Valor recebido</mat-label>
                <span matTextPrefix>R$&nbsp;</span>
                <input matInput appMoeda placeholder="0,00" [ngModel]="recebido()" (ngModelChange)="recebido.set($event)" />
              </mat-form-field>
              <div class="my-2 flex flex-wrap gap-2">
                @for (n of notas; track n) {
                  <button type="button" class="rounded-full border border-surface-border px-3 py-1 text-sm text-zinc-200 hover:border-brand-400" (click)="recebido.set(n)">
                    {{ brl(n) }}
                  </button>
                }
              </div>
              @if (troco() !== null) {
                <p class="mb-3 rounded-lg px-3 py-2 text-center font-semibold" [class]="troco()! >= 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'">
                  {{ troco()! >= 0 ? 'Troco: ' + brl(troco()) : 'Faltam ' + brl(-troco()!) }}
                </p>
              }
            }

            <app-button size="lg" icon="check_circle" [fullWidth]="true" [loading]="salvando()" [disabled]="!podeFinalizar()" (click)="finalizar()">
              Finalizar venda · {{ brl(total()) }}
            </app-button>
          </div>
        </section>
      </aside>
    </div>
  `,
})
export class VendaDiretaComponent implements OnInit {
  protected readonly store = inject(PdvStore);
  private readonly api = inject(ContaApi);
  private readonly clienteApi = inject(ClienteApi);
  private readonly estoque = inject(EstoqueAlertaService);
  private readonly toast = inject(ToastService);

  protected readonly brl = brl;
  protected readonly metodos: MetodoPagamento[] = ['PIX', 'CARTAO', 'DINHEIRO', 'SALDO'];
  protected readonly label = METODO_LABEL;
  protected readonly icone = METODO_ICONE;
  protected readonly notas = [10, 20, 50, 100];

  protected readonly carrinho = signal<LinhaCarrinho[]>([]);
  protected readonly metodo = signal<MetodoPagamento>('PIX');
  protected readonly recebido = signal<number | null>(null);
  protected readonly salvando = signal(false);
  /** Membros (para pagar com saldo); carregados quando "Saldo" é escolhido. */
  private readonly clientes = signal<Cliente[] | null>(null);
  protected readonly clienteId = signal<number | null>(null);
  protected readonly clientesComSaldo = computed(() => (this.clientes() ?? []).filter((c) => c.saldoConta > 0));
  protected readonly clienteEscolhido = computed(() => this.clientesComSaldo().find((c) => c.id === this.clienteId()) ?? null);

  protected readonly reservado = computed(() => new Map(this.carrinho().map((l) => [l.produto.id, l.quantidade])));
  protected readonly itens = computed(() => this.carrinho().reduce((s, l) => s + l.quantidade, 0));
  protected readonly total = computed(() => arred(this.carrinho().reduce((s, l) => s + l.produto.precoVendaAtual * l.quantidade, 0)));
  protected readonly troco = computed(() => {
    const r = this.recebido();
    return r === null || r === undefined || Number.isNaN(r) ? null : arred(r - this.total());
  });
  protected readonly podeFinalizar = computed(
    () =>
      this.carrinho().length > 0 &&
      !this.salvando() &&
      (this.metodo() !== 'DINHEIRO' || this.troco() === null || this.troco()! >= 0) &&
      (this.metodo() !== 'SALDO' || (this.clienteEscolhido()?.saldoConta ?? 0) >= this.total()),
  );

  constructor() {
    // carrega os membros so quando o pagamento com saldo e escolhido
    effect(() => {
      if (this.metodo() === 'SALDO' && this.clientes() === null) untracked(() => this.carregarClientes());
    });
  }

  ngOnInit(): void {
    this.store.carregarProdutos();
  }

  private carregarClientes(): void {
    this.clientes.set([]);
    this.clienteApi.listar().subscribe({ next: (l) => this.clientes.set(l), error: () => this.clientes.set(null) });
  }

  adicionar({ produto, quantidade }: SelecaoProduto): void {
    if (!this.cabe(produto, quantidade)) return;
    this.carrinho.update((l) =>
      l.some((x) => x.produto.id === produto.id)
        ? l.map((x) => (x.produto.id === produto.id ? { ...x, quantidade: x.quantidade + quantidade } : x))
        : [...l, { produto, quantidade }],
    );
  }

  alterar(linha: LinhaCarrinho, delta: number): void {
    if (delta > 0 && !this.cabe(linha.produto, delta)) return;
    const nova = linha.quantidade + delta;
    this.carrinho.update((l) =>
      nova <= 0 ? l.filter((x) => x !== linha) : l.map((x) => (x === linha ? { ...x, quantidade: nova } : x)),
    );
  }

  limpar(): void {
    this.carrinho.set([]);
    this.recebido.set(null);
  }

  finalizar(): void {
    if (!this.podeFinalizar()) return;
    const total = this.total();
    const metodo = this.metodo();
    const troco = metodo === 'DINHEIRO' ? this.troco() : null;
    const cliente = metodo === 'SALDO' ? this.clienteEscolhido() : null;
    this.salvando.set(true);
    this.api
      .vendaDireta({
        itens: this.carrinho().map((l) => ({ produtoId: l.produto.id, quantidade: l.quantidade })),
        pagamentos: total > 0 ? [{ valorPago: total, metodo }] : [],
        clienteId: cliente?.id ?? null,
      })
      .subscribe({
        next: (op) => {
          const extra = troco
            ? ` Troco: ${brl(troco)}.`
            : cliente
              ? ` Saldo de ${cliente.nome}: ${brl(op.conta.clienteSaldo)}.`
              : '';
          this.toast.success(`Venda concluída: ${brl(op.conta.totalVenda)} no ${METODO_LABEL[metodo]}.${extra}`);
          if (cliente) {
            const saldo = op.conta.clienteSaldo ?? 0;
            this.clientes.update((l) => l?.map((c) => (c.id === cliente.id ? { ...c, saldoConta: saldo } : c)) ?? null);
            this.clienteId.set(null);
          }
          for (const a of op.alertasEstoque) {
            const sigla = UNIDADE_SIGLA[a.unidadeMedida as UnidadeMedida] ?? a.unidadeMedida.toLowerCase();
            this.toast.warning(`${a.insumoNome}: restam ${qtd(a.quantidadeAtual, sigla)} (mínimo ${qtd(a.estoqueMinimo, sigla)}).`, 'Estoque baixo');
          }
          this.limpar();
          this.salvando.set(false);
          this.store.carregarProdutos();
          this.estoque.carregar();
        },
        error: () => {
          // erro ja exibido pelo interceptor; atualiza a disponibilidade (estoque/preco podem ter mudado)
          this.salvando.set(false);
          this.store.carregarProdutos();
        },
      });
  }

  /** Respeita o estoque disponivel (itens por dose nao tem limite). */
  private cabe(produto: Produto, adicional: number): boolean {
    if (produto.disponivel === null) return true;
    const restante = produto.disponivel - (this.reservado().get(produto.id) ?? 0);
    if (adicional <= restante) return true;
    this.toast.warning(restante <= 0 ? `${produto.nome} esgotado.` : `Só restam ${restante} de ${produto.nome}.`);
    return false;
  }
}
