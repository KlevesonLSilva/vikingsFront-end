import { ChangeDetectionStrategy, Component, TemplateRef, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIconModule } from '@angular/material/icon';

export interface DataTableColumn<T> {
  /** Identificador unico da coluna. */
  key: string;
  header: string;
  /** Valor exibido. Padrao: row[key]. */
  cell?: (row: T) => string | number | null | undefined;
  align?: 'left' | 'right' | 'center';
  /** Template customizado: recebe { $implicit: row }. */
  template?: TemplateRef<{ $implicit: T }>;
}

/**
 * Tabela generica baseada em mat-table.
 * <app-data-table [data]="itens()" [columns]="colunas" [actions]="acoesTpl" [loading]="carregando()" />
 */
@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [MatPaginatorModule, MatTableModule,MatProgressBarModule, MatIconModule, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="overflow-hidden rounded-xl border border-surface-border bg-surface">
      @if (loading()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <div class="overflow-x-auto">
        <table mat-table [dataSource]="data()" class="!bg-transparent">
          @for (col of columns(); track col.key) {
            <ng-container [matColumnDef]="col.key">
              <th mat-header-cell *matHeaderCellDef [class]="alinhamento(col)" class="!font-semibold !text-zinc-300">
                {{ col.header }}
              </th>
              <td mat-cell *matCellDef="let row" [class]="alinhamento(col)">
                @if (col.template) {
                  <ng-container *ngTemplateOutlet="col.template; context: { $implicit: row }" />
                } @else {
                  {{ valor(col, row) }}
                }
              </td>
            </ng-container>
          }

          @if (actions()) {
            <ng-container matColumnDef="__acoes">
              <th mat-header-cell *matHeaderCellDef class="!text-right !font-semibold !text-zinc-300">Ações</th>
              <td mat-cell *matCellDef="let row" class="!text-right whitespace-nowrap">
                <ng-container *ngTemplateOutlet="actions()!; context: { $implicit: row }" />
              </td>
            </ng-container>
          }

          <tr mat-header-row *matHeaderRowDef="colunasVisiveis()"></tr>
          <tr mat-row *matRowDef="let row; columns: colunasVisiveis()" class="hover:bg-white/[0.03]"
            [class.cursor-pointer]="clicavel()" (click)="clicavel() && linha.emit(row)"></tr>
        </table>
      </div>

      @if (!loading() && data().length === 0) {
        <div class="flex flex-col items-center gap-2 px-6 py-12 text-center text-zinc-400">
          <mat-icon class="!h-10 !w-10 !text-[40px] text-zinc-600">inbox</mat-icon>
          <p>{{ emptyMessage() }}</p>
        </div>
      }

      @if (total() !== null) {
        <mat-paginator class="border-t border-surface-border !bg-transparent" [length]="total()!" [pageIndex]="pageIndex()"
          [pageSize]="pageSize()" [pageSizeOptions]="tamanhos" [showFirstLastButtons]="true"
          aria-label="Paginação da tabela" (page)="paginar.emit($event)" />
      }
    </div>
  `,
})
export class DataTableComponent<T> {
  readonly data = input.required<T[]>();
  readonly columns = input.required<DataTableColumn<T>[]>();
  readonly actions = input<TemplateRef<{ $implicit: T }>>();
  readonly loading = input(false);
  readonly emptyMessage = input('Nenhum registro encontrado.');
  /** Linha inteira clicável: emite (linha). Mantenha também um botão em [actions] para quem usa teclado. */
  readonly clicavel = input(false);
  readonly linha = output<T>();

  /**
   * Paginação no servidor: informe o total de registros para exibir o paginador; [data] é só a página
   * atual. Ver EstadoPagina (shared/utils/paginacao.ts).
   */
  readonly total = input<number | null>(null);
  readonly pageIndex = input(0);
  readonly pageSize = input(10);
  readonly paginar = output<PageEvent>();
  protected readonly tamanhos = [10, 20, 50, 100];

  protected readonly colunasVisiveis = computed(() => {
    const keys = this.columns().map((c) => c.key);
    return this.actions() ? [...keys, '__acoes'] : keys;
  });

  protected valor(col: DataTableColumn<T>, row: T): string | number {
    const v = col.cell ? col.cell(row) : (row as Record<string, unknown>)[col.key];
    return v === null || v === undefined ? '—' : (v as string | number);
  }

  protected alinhamento(col: DataTableColumn<T>): string {
    // numeros alinhados a direita usam algarismos tabulares (colunas alinham verticalmente)
    return col.align === 'right' ? '!text-right tabular-nums' : col.align === 'center' ? '!text-center' : '';
  }
}
