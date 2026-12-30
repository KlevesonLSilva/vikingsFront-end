import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatRippleModule } from '@angular/material/core';
import { map } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { EstoqueAlertaService } from '../../core/estoque/estoque-alerta.service';
import { PERFIL_LABEL, Perfil } from '../../core/models/usuario.model';
import { ConfirmDialogService } from '../../shared/components';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  /** Vazio = todos os perfis. */
  perfis?: Perfil[];
}

const GESTORES: Perfil[] = ['ROLE_ADMIN', 'ROLE_GERENTE'];

/** Itens do menu (filtrados pelo perfil do usuario). */
const NAV: NavItem[] = [
  { label: 'Início', icon: 'home', link: '/inicio' },
  { label: 'PDV', icon: 'point_of_sale', link: '/pdv' },
  { label: 'Contas fechadas', icon: 'receipt_long', link: '/contas', perfis: ['ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'] },
  { label: 'Estoque', icon: 'warehouse', link: '/estoque' },
  { label: 'Compras', icon: 'shopping_cart', link: '/compras', perfis: GESTORES },
  { label: 'Membros', icon: 'badge', link: '/clientes' },
  { label: 'Relatórios', icon: 'insights', link: '/relatorios', perfis: GESTORES },
  { label: 'Usuários', icon: 'group', link: '/usuarios', perfis: ['ROLE_ADMIN'] },
];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatIconModule, MatMenuModule, MatRippleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-sidenav-container class="h-screen !bg-surface-base">
      <mat-sidenav
        #sidenav
        [mode]="mobile() ? 'over' : 'side'"
        [opened]="!mobile()"
        class="!w-64 !rounded-none !border-r !border-surface-border !bg-surface"
      >
        <div class="flex h-16 items-center gap-2 border-b border-surface-border px-5">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-400 text-zinc-950">
            <mat-icon>sports_bar</mat-icon>
          </span>
          <span class="text-lg font-bold text-zinc-50">Vikings <span class="text-brand-400">Bar</span></span>
        </div>

        <nav class="flex flex-col gap-1 p-3" aria-label="Menu principal">
          @for (item of menu(); track item.link) {
            <a
              matRipple
              [routerLink]="item.link"
              routerLinkActive="!bg-brand-400/15 !text-brand-300"
              class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-zinc-50"
              (click)="mobile() && sidenav.close()"
            >
              <mat-icon>{{ item.icon }}</mat-icon>
              {{ item.label }}
            </a>
          }
        </nav>
      </mat-sidenav>

      <mat-sidenav-content class="flex flex-col">
        <header class="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b border-surface-border bg-surface-base/90 px-4 backdrop-blur">
          @if (mobile()) {
            <button
              type="button"
              class="rounded-lg p-2 text-zinc-300 hover:bg-white/5"
              aria-label="Abrir menu"
              (click)="sidenav.toggle()"
            >
              <mat-icon>menu</mat-icon>
            </button>
          }
          <div class="flex-1"></div>

          <!-- Alerta permanente de estoque baixo (icone + texto, nunca so cor) -->
          @if (estoque.totalAlertas() > 0) {
            <a routerLink="/estoque" [queryParams]="{ filtro: 'baixo' }"
              class="flex items-center gap-2 rounded-lg border border-brand-400/40 bg-brand-400/10 px-3 py-1.5 text-sm font-medium text-brand-300 hover:bg-brand-400/20"
              [attr.aria-label]="estoque.totalAlertas() + ' insumo(s) com estoque baixo ou zerado. Ver estoque.'">
              <mat-icon class="!h-5 !w-5 !text-[20px]">warning</mat-icon>
              <span>{{ estoque.totalAlertas() }}<span class="hidden sm:inline"> com estoque baixo</span></span>
            </a>
          }

          <button
            type="button"
            matRipple
            [matMenuTriggerFor]="menuUsuario"
            class="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-white/5"
          >
            <span class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-400 font-bold text-zinc-950">
              {{ iniciais() }}
            </span>
            <span class="hidden text-left sm:block">
              <span class="block text-sm font-medium text-zinc-50">{{ auth.usuario()?.nome }}</span>
              <span class="block text-xs text-zinc-400">{{ perfilLabel() }}</span>
            </span>
            <mat-icon class="text-zinc-400">expand_more</mat-icon>
          </button>
          <mat-menu #menuUsuario="matMenu" xPosition="before">
            <button mat-menu-item (click)="sair()">
              <mat-icon>logout</mat-icon>
              <span>Sair</span>
            </button>
          </mat-menu>
        </header>

        <main class="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class ShellComponent implements OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly estoque = inject(EstoqueAlertaService);
  private readonly confirm = inject(ConfirmDialogService);

  constructor() {
    // Alerta de estoque baixo sempre atualizado enquanto o usuario estiver logado
    this.estoque.iniciar();
  }

  ngOnDestroy(): void {
    this.estoque.parar();
  }

  protected readonly mobile = toSignal(
    inject(BreakpointObserver).observe('(max-width: 1023px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  protected readonly menu = computed(() => {
    const perfil = this.auth.perfil();
    return NAV.filter((i) => !i.perfis?.length || (perfil !== null && i.perfis.includes(perfil)));
  });

  protected readonly perfilLabel = computed(() => {
    const p = this.auth.perfil();
    return p ? PERFIL_LABEL[p] : '';
  });

  protected readonly iniciais = computed(() =>
    (this.auth.usuario()?.nome ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join(''),
  );

  sair(): void {
    this.confirm
      .ask({ titulo: 'Sair do sistema', mensagem: 'Deseja encerrar sua sessão?', textoConfirmar: 'Sair' })
      .subscribe((ok) => ok && this.auth.logout());
  }
}
