import { signal } from '@angular/core';
import { Observable } from 'rxjs';

import { Pagina } from '../../core/models/pagina.model';

/**
 * Estado de uma tabela paginada no servidor. A tela informa como buscar uma página (lendo os
 * próprios filtros na hora da chamada) e liga os signals ao <app-data-table>:
 *   [data]="pag.itens()" [loading]="pag.carregando()" [total]="pag.total()"
 *   [pageIndex]="pag.pagina()" [pageSize]="pag.tamanho()" (paginar)="pag.mudar($event)"
 */
export class EstadoPagina<T> {
  readonly itens = signal<T[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(0);
  readonly tamanho = signal(10);
  readonly carregando = signal(false);
  /** Descarta respostas de buscas antigas (digitação rápida, troca de página durante a carga). */
  private pedido = 0;

  constructor(
    private readonly buscar: (page: number, size: number) => Observable<Pagina<T>>,
    tamanho = 10,
  ) {
    this.tamanho.set(tamanho);
  }

  /** Recarrega a página atual (depois de salvar, excluir etc.). */
  carregar(): void {
    const pedido = ++this.pedido;
    this.carregando.set(true);
    this.buscar(this.pagina(), this.tamanho()).subscribe({
      next: (p) => {
        if (pedido !== this.pedido) return;
        // a página esvaziou (ex.: excluiu o último registro dela): volta para a última que existe
        if (p.content.length === 0 && this.pagina() > 0) {
          this.pagina.set(Math.max(0, p.page.totalPages - 1));
          this.carregar();
          return;
        }
        this.itens.set(p.content);
        this.total.set(p.page.totalElements);
        this.carregando.set(false);
      },
      error: () => {
        if (pedido === this.pedido) this.carregando.set(false);
      },
    });
  }

  /** Volta para a primeira página (quando um filtro ou a busca muda). */
  primeira(): void {
    this.pagina.set(0);
    this.carregar();
  }

  /** Evento do paginador: mudar o tamanho volta para a primeira página. */
  mudar(e: { pageIndex: number; pageSize: number }): void {
    this.pagina.set(e.pageSize === this.tamanho() ? e.pageIndex : 0);
    this.tamanho.set(e.pageSize);
    this.carregar();
  }
}
