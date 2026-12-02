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
  ProdutoCardComponent,
  SearchInputComponent,
} from '../../shared/components';
import { brl, normalizar } from '../../shared/utils/format';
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
    PagamentoPanelComponent,
    ProdutoCardComponent,
    SearchInputComponent,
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
            <div class="mb-3 flex flex-col gap-3 xl:flex-row xl:items-center">
              <app-search-input class="w-full xl:max-w-xs" placeholder="Buscar produto" [(value)]="busca" />
              <div class="flex items-center gap-2" role="radiogroup" aria-label="Quantidade por toque">
                <span class="text-sm text-zinc-400">Qtd/toque</span>
                @for (q of multiplicadores; track q) {
                  <button type="button" role="radio" [attr.aria-checked]="multiplicador() === q"
                    class="h-9 w-9 rounded-lg border text-sm font-bold transition-colors"
                    [class]="multiplicador() === q ? 'border-brand-400 bg-brand-400 text-zinc-950' : 'border-surface-border text-zinc-200 hover:border-brand-400'"
                    (click)="multiplicador.set(q)">{{ q }}</button>
                }
              </div>
            </div>

            <div class="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorias">
              <button type="button" class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors"
                [class]="categoria() === null ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300'"
                (click)="categoria.set(null)">Todos</button>
              @for (cat of store.categorias(); track cat) {
                <button type="button" class="shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors"
                  [class]="categoria() === cat ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300'"
                  (click)="categoria.set(cat)">{{ cat }}</button>
              }
            </div>

            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              @for (p of produtosFiltrados(); track p.id) {
                <app-produto-card [nome]="p.nome" [preco]="p.precoVendaAtual" [subtitulo]="categoria() ? '' : p.categoria"
                  [disponivel]="p.disponivel" (selecionar)="store.adicionar(p, multiplicador())" />
              } @empty {
                <p class="col-span-full py-10 text-center text-zinc-500">Nenhum produto encontrado.</p>
              }
            </div>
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
                <li class="flex items-center gap-2 px-4 py-3">
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-zinc-100">
                      <span class="text-brand-300">{{ i.quantidade }}×</span> {{ i.produtoNome }}
                    </p>
                    <p class="text-xs text-zinc-500">{{ brl(i.valorUnitario) }} cada</p>
                  </div>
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
                </li>
              } @empty {
                <li class="px-4 py-10 text-center text-sm text-zinc-500">Toque em um produto para adicioná-lo.</li>
              }
            </ul>

            <div class="border-t border-surface-border px-4 py-4">
              @if (c.totalCusto !== null && c.totalVenda > 0) {
                <p class="mb-1 flex justify-between text-xs text-zinc-500"><span>Custo</span><span>{{ brl(c.totalCusto) }}</span></p>
              }
              <p class="flex items-end justify-between">
                <span class="text-zinc-400">Total</span>
                <span class="text-3xl font-bold text-brand-300">{{ brl(c.totalVenda) }}</span>
              </p>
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
  protected readonly multiplicadores = [1, 2, 3, 4, 5];
  protected readonly multiplicador = signal(1);
  protected readonly busca = signal('');
  protected readonly categoria = signal<string | null>(null);

  private readonly comandaRef = viewChild<ElementRef<HTMLElement>>('comanda');

  protected readonly conta = this.store.conta;
  protected readonly titulo = computed(() => {
    const c = this.conta();
    return c ? tituloConta(c) : '';
  });
  protected readonly podeFechar = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'));

  protected readonly produtosFiltrados = computed(() => {
    const t = normalizar(this.busca().trim());
    const cat = this.categoria();
    return this.store
      .produtos()
      .filter((p) => (!cat || p.categoria === cat) && (!t || normalizar(p.nome).includes(t)));
  });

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
        mensagem: `Fechar ${tituloConta(c)} com total de ${brl(c.totalVenda)}? Não será possível adicionar itens depois (a menos que seja reaberta).`,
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
