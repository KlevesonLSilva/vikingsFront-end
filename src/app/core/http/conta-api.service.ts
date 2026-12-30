import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AbrirContaRequest, Conta, ContaResumo, MetodoPagamento, OperacaoConta, StatusConta, VendaDiretaRequest } from '../models/conta.model';
import { Pagina, ParamsPagina } from '../models/pagina.model';
import { paraParams } from './crud-api';

@Injectable({ providedIn: 'root' })
export class ContaApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contas`;

  listar(status: StatusConta): Observable<Conta[]> {
    return this.http.get<Conta[]>(this.url, { params: { status } });
  }

  /** Histórico de contas encerradas (fechadas e pagas): filtros `status`, `tipo`, `de`, `ate` e `busca`. */
  pagina(params: ParamsPagina): Observable<Pagina<ContaResumo>> {
    return this.http.get<Pagina<ContaResumo>>(`${this.url}/pagina`, { params: paraParams(params) });
  }

  buscar(id: number): Observable<Conta> {
    return this.http.get<Conta>(`${this.url}/${id}`);
  }

  abrir(req: AbrirContaRequest): Observable<Conta> {
    return this.http.post<Conta>(this.url, req);
  }

  /** Lança, fecha e recebe numa única transação (cliente que paga na hora no balcão). */
  vendaDireta(req: VendaDiretaRequest): Observable<OperacaoConta> {
    return this.http.post<OperacaoConta>(`${this.url}/venda-direta`, req);
  }

  cancelar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  adicionarItem(contaId: number, produtoId: number, quantidade: number): Observable<OperacaoConta> {
    return this.http.post<OperacaoConta>(`${this.url}/${contaId}/itens`, { produtoId, quantidade });
  }

  removerItem(
    contaId: number,
    itemId: number,
    devolverAoEstoque: boolean,
    quantidade?: number,
    motivo?: string | null,
  ): Observable<OperacaoConta> {
    let params = new HttpParams().set('devolverAoEstoque', devolverAoEstoque);
    if (quantidade) params = params.set('quantidade', quantidade);
    if (motivo) params = params.set('motivo', motivo);
    return this.http.delete<OperacaoConta>(`${this.url}/${contaId}/itens/${itemId}`, { params });
  }

  fechar(id: number): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/${id}/fechar`, null);
  }

  reabrir(id: number): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/${id}/reabrir`, null);
  }

  pagar(id: number, valorPago: number, metodo: MetodoPagamento): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/${id}/pagamentos`, { valorPago, metodo });
  }

  estornarPagamento(id: number, pagamentoId: number): Observable<Conta> {
    return this.http.delete<Conta>(`${this.url}/${id}/pagamentos/${pagamentoId}`);
  }
}
