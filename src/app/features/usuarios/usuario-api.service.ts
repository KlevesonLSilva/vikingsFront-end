import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina } from '../../core/models/pagina.model';
import { Usuario, UsuarioCreateRequest, UsuarioUpdateRequest } from '../../core/models/usuario.model';

@Injectable({ providedIn: 'root' })
export class UsuarioApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  pagina(page: number, size: number): Observable<Pagina<Usuario>> {
    return this.http.get<Pagina<Usuario>>(`${this.url}/pagina`, { params: { page, size } });
  }

  criar(req: UsuarioCreateRequest): Observable<Usuario> {
    return this.http.post<Usuario>(this.url, req);
  }

  atualizar(id: number, req: UsuarioUpdateRequest): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/${id}`, req);
  }
}
