import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import {
  AjusteEstoqueRequest,
  Cliente,
  ClienteRequest,
  Insumo,
  InsumoRequest,
  LoteCompra,
  LoteCompraRequest,
  MovimentoSaldo,
  Produto,
  ProdutoRequest,
  RecargaRequest,
} from '../models/cadastros.model';
import { CrudApi } from './crud-api';

@Injectable({ providedIn: 'root' })
export class ClienteApi extends CrudApi<Cliente, ClienteRequest> {
  protected readonly path = 'clientes';

  extrato(id: number): Observable<MovimentoSaldo[]> {
    return this.http.get<MovimentoSaldo[]>(`${this.url}/${id}/saldo/movimentos`);
  }

  /** Cliente deixa dinheiro como crédito. Devolve o cliente com o saldo atualizado. */
  recarregar(id: number, req: RecargaRequest): Observable<Cliente> {
    return this.http.post<Cliente>(`${this.url}/${id}/saldo/recargas`, req);
  }

  estornarRecarga(id: number, movimentoId: number): Observable<Cliente> {
    return this.http.post<Cliente>(`${this.url}/${id}/saldo/recargas/${movimentoId}/estorno`, null);
  }
}

@Injectable({ providedIn: 'root' })
export class InsumoApi extends CrudApi<Insumo, InsumoRequest> {
  protected readonly path = 'insumos';

  ajustar(id: number, req: AjusteEstoqueRequest): Observable<Insumo> {
    return this.http.post<Insumo>(`${this.url}/${id}/ajuste`, req);
  }
}

@Injectable({ providedIn: 'root' })
export class LoteCompraApi extends CrudApi<LoteCompra, LoteCompraRequest> {
  protected readonly path = 'lotes-compra';
}

@Injectable({ providedIn: 'root' })
export class ProdutoApi extends CrudApi<Produto, ProdutoRequest> {
  protected readonly path = 'produtos';

  categorias(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/categorias`);
  }
}
