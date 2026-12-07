import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { interval } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { Conta, tituloConta } from '../../core/models/conta.model';
import { ButtonComponent, MesaCardComponent, PageHeaderComponent, SearchInputComponent } from '../../shared/components';
import { brl, normalizar } from '../../shared/utils/format';
import { AbrirContaDialogComponent } from './abrir-conta-dialog.component';
import { PdvStore } from './pdv.store';

type Aba = 'ABERTAS' | 'FECHADAS';
type FiltroTipo = 'TODAS' | 'MEMBRO' | 'TEMPORARIA';

@Component({
  selector: 'app-pdv-mesas',
  standalone: true,
  imports: [MatIconModule, MatProgressBarModule, ButtonComponent, MesaCardComponent, PageHeaderComponent, SearchInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="PDV" subtitle="Mesas e contas em atendimento" icon="point_of_sale">
      <app-button variant="secondary" icon="refresh" ariaLabel="Atualizar" (click)="store.carregarContas()" />
      @if (podeReceber()) {
        <app-button variant="secondary" icon="shopping_bag" size="lg" (click)="vendaDireta()">Venda direta</app-button>
      }
      <app-button icon="add" size="lg" (click)="abrirConta()">Abrir conta</app-button>
    </app-page-header>

    <div class="mb-4 flex flex-wrap items-center gap-2" role="tablist">
      @for (a of abas(); track a.id) {
        <button type="button" role="tab" [attr.aria-selected]="aba() === a.id"
          class="flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors"
          [class]="aba() === a.id ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
          (click)="aba.set(a.id)">
          {{ a.label }}
          <span class="rounded-full bg-white/10 px-2 text-xs">{{ a.qtd }}</span>
        </button>
      }
      <span class="ml-auto text-sm text-zinc-400">Em aberto: <strong class="text-zinc-100">{{ totalEmAberto() }}</strong></span>
    </div>

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <app-search-input class="w-full sm:max-w-xs" placeholder="Buscar por nome ou mesa" [(value)]="busca" />
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo de conta">
        @for (f of filtrosTipo; track f.id) {
          <button type="button" [attr.aria-pressed]="tipo() === f.id"
            class="rounded-full border px-4 py-2 text-sm font-medium transition-colors"
            [class]="tipo() === f.id ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
            (click)="tipo.set(f.id)">
            {{ f.label }}
          </button>
        }
      </div>
    </div>

    @if (store.carregando()) {
      <mat-progress-bar mode="indeterminate" class="mb-4" />
    }

    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      @for (c of lista(); track c.id) {
        <app-mesa-card [conta]="c" [agora]="agora()" (abrir)="entrar(c)" />
      } @empty {
        @if (!store.carregando() && filtrando()) {
          <div class="col-span-full flex flex-col items-center gap-3 rounded-xl border border-dashed border-surface-border px-6 py-16 text-center text-zinc-400">
            <mat-icon class="!h-12 !w-12 !text-[48px] text-zinc-600">search_off</mat-icon>
            <p>Nenhuma conta encontrada com esse filtro.</p>
            <app-button variant="secondary" (click)="limparFiltros()">Limpar filtros</app-button>
          </div>
        } @else if (!store.carregando()) {
          <div class="col-span-full flex flex-col items-center gap-3 rounded-xl border border-dashed border-surface-border px-6 py-16 text-center text-zinc-400">
            <mat-icon class="!h-12 !w-12 !text-[48px] text-zinc-600">{{ aba() === 'ABERTAS' ? 'table_restaurant' : 'task_alt' }}</mat-icon>
            <p>{{ aba() === 'ABERTAS' ? 'Nenhuma conta aberta.' : 'Nenhuma conta aguardando pagamento.' }}</p>
            @if (aba() === 'ABERTAS') {
              <app-button icon="add" (click)="abrirConta()">Abrir a primeira conta</app-button>
            }
          </div>
        }
      }
    </div>
  `,
})
export class PdvMesasComponent implements OnInit {
  protected readonly store = inject(PdvStore);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly aba = signal<Aba>('ABERTAS');
  protected readonly agora = signal(Date.now());

  protected readonly busca = signal('');
  protected readonly tipo = signal<FiltroTipo>('TODAS');
  protected readonly filtrosTipo: { id: FiltroTipo; label: string }[] = [
    { id: 'TODAS', label: 'Todas' },
    { id: 'MEMBRO', label: 'Membros' },
    { id: 'TEMPORARIA', label: 'Não membros' },
  ];
  protected readonly filtrando = computed(() => !!this.busca().trim() || this.tipo() !== 'TODAS');

  private readonly abertas = computed(() => this.filtrar(this.store.abertas()));
  private readonly fechadas = computed(() => this.filtrar(this.store.fechadas()));

  /** As quantidades das abas acompanham o filtro, para mostrar em qual delas está a conta procurada. */
  protected readonly abas = computed(() => [
    { id: 'ABERTAS' as Aba, label: 'Abertas', qtd: this.abertas().length },
    { id: 'FECHADAS' as Aba, label: 'Aguardando pagamento', qtd: this.fechadas().length },
  ]);

  protected readonly lista = computed<Conta[]>(() => (this.aba() === 'ABERTAS' ? this.abertas() : this.fechadas()));

  /** Quanto ainda falta receber (saldo = total - pago; contas de membro reabertas podem ter pagamento parcial). */
  protected readonly totalEmAberto = computed(() =>
    brl([...this.store.abertas(), ...this.store.fechadas()].reduce((s, c) => s + c.saldoRestante, 0)),
  );

  ngOnInit(): void {
    this.store.carregarContas();
    // Atualiza status das mesas (outros terminais) e o tempo de permanencia
    interval(30_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.agora.set(Date.now());
        this.store.carregarContas();
      });
  }

  /** Venda direta recebe na hora: mesmos perfis que fecham conta e registram pagamento. */
  protected readonly podeReceber = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'));

  vendaDireta(): void {
    this.router.navigate(['/pdv/venda-direta']);
  }

  abrirConta(): void {
    this.dialog
      .open<AbrirContaDialogComponent, void, Conta>(AbrirContaDialogComponent, { width: '520px', maxWidth: 'calc(100vw - 32px)' })
      .afterClosed()
      .subscribe((c) => c && this.entrar(c));
  }

  limparFiltros(): void {
    this.busca.set('');
    this.tipo.set('TODAS');
  }

  private filtrar(contas: Conta[]): Conta[] {
    const termo = normalizar(this.busca().trim());
    const tipo = this.tipo();
    return contas.filter(
      (c) => (tipo === 'TODAS' || c.tipo === tipo) && (!termo || normalizar(tituloConta(c)).includes(termo)),
    );
  }

  entrar(c: Conta): void {
    this.router.navigate(['/pdv/contas', c.id]);
  }
}
