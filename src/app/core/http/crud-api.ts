import { HttpClient, HttpParams } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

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

  listar(params?: Record<string, string | number | null | undefined>): Observable<T[]> {
    let p = new HttpParams();
    Object.entries(params ?? {}).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
    });
    return this.http.get<T[]>(this.url, { params: p });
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
