import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { CompraRequest, CompraResponse, Item, ItemRequest } from '../models/item.model';
import { CrudApi } from './crud-api';

/** Cadastro simplificado de itens (o que se vende + estoque) e compras. */
@Injectable({ providedIn: 'root' })
export class ItemApi extends CrudApi<Item, ItemRequest> {
  protected readonly path = 'itens';

  categorias(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/categorias`);
  }

  comprar(req: CompraRequest): Observable<CompraResponse> {
    return this.http.post<CompraResponse>(`${this.url}/compras`, req);
  }
}
