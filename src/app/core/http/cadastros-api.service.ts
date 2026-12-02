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
  Produto,
  ProdutoRequest,
} from '../models/cadastros.model';
import { CrudApi } from './crud-api';

@Injectable({ providedIn: 'root' })
export class ClienteApi extends CrudApi<Cliente, ClienteRequest> {
  protected readonly path = 'clientes';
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
