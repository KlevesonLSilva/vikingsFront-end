import { Injectable } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos do paginador em português. */
@Injectable()
export class PaginatorIntlPt extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Por página';
  override nextPageLabel = 'Próxima página';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primeira página';
  override lastPageLabel = 'Última página';

  override getRangeLabel = (page: number, pageSize: number, length: number): string => {
    if (length === 0 || pageSize === 0) return '0 de 0';
    const inicio = page * pageSize + 1;
    const fim = Math.min(inicio + pageSize - 1, length);
    return `${inicio}–${fim} de ${length}`;
  };
}
