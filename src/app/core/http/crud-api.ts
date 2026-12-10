import { HttpClient, HttpParams } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina, ParamsPagina } from '../models/pagina.model';

/** Monta os parâmetros de consulta omitindo nulos e vazios. */
export function paraParams(params?: Record<string, string | number | null | undefined>): HttpParams {
  let p = new HttpParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  });
  return p;
}

/**
 * Base para servicos REST de CRUD.
 * @Injectable({ providedIn: 'root' }) export class ClienteApi extends CrudApi<Cliente, ClienteRequest> { path = 'clientes'; }
 */
export abstract class CrudApi<T, Req> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly path: string;

  protected get url(): string {
    return `${environment.apiUrl}/${this.path}`;
  }

  /** Lista completa (seletores, catálogo). Tabelas usam {@link pagina}. */
  listar(params?: Record<string, string | number | null | undefined>): Observable<T[]> {
    return this.http.get<T[]>(this.url, { params: paraParams(params) });
  }

  /** Uma página da listagem (`GET .../pagina`, Pageable no backend) com os filtros da tela. */
  pagina(params: ParamsPagina): Observable<Pagina<T>> {
    return this.http.get<Pagina<T>>(`${this.url}/pagina`, { params: paraParams(params) });
  }

  buscar(id: number): Observable<T> {
    return this.http.get<T>(`${this.url}/${id}`);
  }

  criar(req: Req): Observable<T> {
    return this.http.post<T>(this.url, req);
  }

  atualizar(id: number, req: Req): Observable<T> {
    return this.http.put<T>(`${this.url}/${id}`, req);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
