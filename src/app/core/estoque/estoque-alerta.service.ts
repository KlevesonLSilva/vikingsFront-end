import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';

import { ItemApi } from '../http/item-api.service';
import { Item } from '../models/item.model';

/**
 * Estado global do estoque (signals): alimenta a tela de Estoque, o alerta permanente de
 * estoque baixo no topo e os relatorios. Atualiza periodicamente e sob demanda (apos vendas/compras).
 */
@Injectable({ providedIn: 'root' })
export class EstoqueAlertaService {
  private readonly api = inject(ItemApi);
  private readonly _itens = signal<Item[]>([]);
  private auto?: Subscription;

  readonly itens = this._itens.asReadonly();
  /** Itens por UNIDADE abaixo do minimo ou zerados (DOSE nunca entra: venda livre). */
  readonly abaixoDoMinimo = computed(() =>
    this._itens().filter((i) => i.tipo === 'UNIDADE' && (i.abaixoDoMinimo || (i.quantidadeAtual ?? 0) <= 0)),
  );
  readonly totalAlertas = computed(() => this.abaixoDoMinimo().length);

  carregar(): void {
    this.api.listar().subscribe({ next: (l) => this._itens.set(l), error: () => undefined });
  }

  /** Inicia a atualizacao automatica (chamado pelo layout autenticado). */
  iniciar(periodoMs = 60_000): void {
    this.carregar();
    if (!this.auto) this.auto = interval(periodoMs).subscribe(() => this.carregar());
  }

  parar(): void {
    this.auto?.unsubscribe();
    this.auto = undefined;
    this._itens.set([]);
  }
}
