import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina } from '../models/pagina.model';
import { Dre, Perda, PontoDiario, ProdutoVendido } from '../models/relatorio.model';

/** Datas no formato AAAA-MM-DD, inclusivas. */
export interface Periodo {
  de: string;
  ate: string;
}

@Injectable({ providedIn: 'root' })
export class RelatorioApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/relatorios`;

  dre(p: Periodo): Observable<Dre> {
    return this.http.get<Dre>(`${this.url}/dre`, { params: { ...p } });
  }

  serieDiaria(p: Periodo): Observable<PontoDiario[]> {
    return this.http.get<PontoDiario[]>(`${this.url}/serie-diaria`, { params: { ...p } });
  }

  produtos(p: Periodo): Observable<ProdutoVendido[]> {
    return this.http.get<ProdutoVendido[]>(`${this.url}/produtos`, { params: { ...p } });
  }

  /** Tabela "Produtos vendidos" (a lista completa de {@link produtos} alimenta o gráfico por categoria). */
  produtosPagina(p: Periodo, page: number, size: number): Observable<Pagina<ProdutoVendido>> {
    return this.http.get<Pagina<ProdutoVendido>>(`${this.url}/produtos/pagina`, { params: { ...p, page, size } });
  }

  perdasPagina(p: Periodo, page: number, size: number): Observable<Pagina<Perda>> {
    return this.http.get<Pagina<Perda>>(`${environment.apiUrl}/perdas/pagina`, { params: { ...p, page, size } });
  }
}
