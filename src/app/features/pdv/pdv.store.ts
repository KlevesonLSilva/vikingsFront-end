import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, Subject, catchError, concatMap, finalize, forkJoin, tap } from 'rxjs';

import { ContaApi } from '../../core/http/conta-api.service';
import { ProdutoApi } from '../../core/http/cadastros-api.service';
import { Produto, UNIDADE_SIGLA, UnidadeMedida } from '../../core/models/cadastros.model';
import { AbrirContaRequest, Conta, MetodoPagamento, OperacaoConta } from '../../core/models/conta.model';
import { EstoqueAlertaService } from '../../core/estoque/estoque-alerta.service';
import { ToastService } from '../../core/toast/toast.service';
import { qtd } from '../../shared/utils/format';

/**
 * Estado do PDV baseado em Signals: contas (status das mesas), conta em atendimento
 * (comanda/carrinho) e catalogo de produtos. Toda operacao atualiza os signals
 * com a resposta do backend, que e a fonte da verdade (estoque/fotografia de preco).
 */
@Injectable({ providedIn: 'root' })
export class PdvStore {
  private readonly api = inject(ContaApi);
  private readonly produtoApi = inject(ProdutoApi);
  private readonly toast = inject(ToastService);
  private readonly estoque = inject(EstoqueAlertaService);

  // ---- estado
  private readonly _abertas = signal<Conta[]>([]);
  private readonly _fechadas = signal<Conta[]>([]);
  private readonly _conta = signal<Conta | null>(null);
  private readonly _produtos = signal<Produto[]>([]);
  private readonly _carregando = signal(false);
  /** Quantidade de operacoes de item em andamento (feedback visual sem bloquear a tela). */
  private readonly _pendentes = signal(0);

  // ---- leitura
  readonly abertas = this._abertas.asReadonly();
  readonly fechadas = this._fechadas.asReadonly();
  readonly conta = this._conta.asReadonly();
  readonly produtos = this._produtos.asReadonly();
  readonly carregando = this._carregando.asReadonly();
  readonly ocupado = computed(() => this._pendentes() > 0);

  readonly categorias = computed(() =>
    [...new Set(this._produtos().map((p) => p.categoria))].sort((a, b) => a.localeCompare(b)),
  );

  readonly mesasOcupadas = computed(
    () => new Set(this._abertas().map((c) => (c.identificacaoMesa ?? '').toLowerCase()).filter(Boolean)),
  );

  // ---- carregamento

  carregarContas(): void {
    this._carregando.set(true);
    forkJoin({ abertas: this.api.listar('ABERTA'), fechadas: this.api.listar('FECHADA') })
      .pipe(finalize(() => this._carregando.set(false)))
      .subscribe(({ abertas, fechadas }) => {
        this._abertas.set(abertas);
        this._fechadas.set(fechadas);
      });
  }

  carregarConta(id: number): void {
    if (this._conta()?.id !== id) this._conta.set(null);
    this._carregando.set(true);
    this.api
      .buscar(id)
      .pipe(finalize(() => this._carregando.set(false)))
      .subscribe((c) => this._conta.set(c));
  }

  carregarProdutos(): void {
    this.produtoApi.listar().subscribe((p) => this._produtos.set(p));
  }

  sairDaConta(): void {
    this._conta.set(null);
  }

  // ---- operacoes

  abrir(req: AbrirContaRequest): Observable<Conta> {
    return this.api.abrir(req).pipe(
      tap((c) => {
        this._abertas.update((l) => [...l, c]);
        this._conta.set(c);
      }),
    );
  }

  cancelar(c: Conta): Observable<void> {
    return this.api.cancelar(c.id).pipe(tap(() => this.remover(c.id)));
  }

  /**
   * Toques rapidos enfileiram adicoes; sao enviadas uma a uma (concatMap) para que a
   * comanda reflita sempre a resposta mais recente, sem corrida entre requisicoes.
   */
  private readonly filaAdicoes = new Subject<{ contaId: number; produto: Produto; quantidade: number }>();

  constructor() {
    this.filaAdicoes
      .pipe(
        concatMap(({ contaId, produto, quantidade }) =>
          this.api.adicionarItem(contaId, produto.id, quantidade).pipe(
            tap((op) => {
              this.aplicar(op);
              this.toast.show('success', `${quantidade}× ${produto.nome} adicionado.`, undefined, 1500);
            }),
            catchError(() => EMPTY), // erro ja exibido pelo errorInterceptor
            finalize(() => this.concluirOperacao()),
          ),
        ),
      )
      .subscribe();
  }

  adicionar(produto: Produto, quantidade: number): void {
    const c = this._conta();
    if (!c || c.status !== 'ABERTA') return;
    this._pendentes.update((n) => n + 1);
    this.filaAdicoes.next({ contaId: c.id, produto, quantidade });
  }

  removerItem(itemId: number, devolver: boolean, quantidade: number, motivo: string | null): Observable<OperacaoConta> {
    const c = this._conta()!;
    this._pendentes.update((n) => n + 1);
    return this.api.removerItem(c.id, itemId, devolver, quantidade, motivo).pipe(
      tap((op) => this.aplicar(op)),
      finalize(() => this.concluirOperacao()),
    );
  }

  fechar(): Observable<Conta> {
    return this.api.fechar(this._conta()!.id).pipe(tap((c) => this.substituir(c)));
  }

  reabrir(): Observable<Conta> {
    return this.api.reabrir(this._conta()!.id).pipe(tap((c) => this.substituir(c)));
  }

  pagar(valor: number, metodo: MetodoPagamento): Observable<Conta> {
    return this.api.pagar(this._conta()!.id, valor, metodo).pipe(tap((c) => this.substituir(c)));
  }

  estornarPagamento(pagamentoId: number): Observable<Conta> {
    return this.api.estornarPagamento(this._conta()!.id, pagamentoId).pipe(tap((c) => this.substituir(c)));
  }

  // ---- auxiliares

  /** Ao esvaziar a fila de operacoes, sincroniza disponibilidade dos produtos e o alerta de estoque. */
  private concluirOperacao(): void {
    this._pendentes.update((n) => n - 1);
    if (this._pendentes() === 0) {
      this.carregarProdutos();
      this.estoque.carregar();
    }
  }

  private aplicar(op: OperacaoConta): void {
    this.substituir(op.conta);
    for (const a of op.alertasEstoque) {
      const sigla = UNIDADE_SIGLA[a.unidadeMedida as UnidadeMedida] ?? a.unidadeMedida.toLowerCase();
      this.toast.warning(`${a.insumoNome}: restam ${qtd(a.quantidadeAtual, sigla)} (mínimo ${qtd(a.estoqueMinimo, sigla)}).`, 'Estoque baixo');
    }
  }

  /** Atualiza a conta em atendimento e move-a para a lista certa conforme o status. */
  private substituir(c: Conta): void {
    if (this._conta()?.id === c.id) this._conta.set(c);
    this.remover(c.id);
    if (c.status === 'ABERTA') this._abertas.update((l) => [...l, c].sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura)));
    if (c.status === 'FECHADA') this._fechadas.update((l) => [...l, c]);
  }

  private remover(id: number): void {
    this._abertas.update((l) => l.filter((x) => x.id !== id));
    this._fechadas.update((l) => l.filter((x) => x.id !== id));
  }
}
