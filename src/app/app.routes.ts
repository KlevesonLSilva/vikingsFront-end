import { Routes } from '@angular/router';

import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { Perfil } from './core/models/usuario.model';

const GESTORES: Perfil[] = ['ROLE_ADMIN', 'ROLE_GERENTE'];

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Início · Vikings Bar',
        loadComponent: () => import('./features/inicio/inicio.component').then((m) => m.InicioComponent),
      },
      {
        path: 'pdv',
        title: 'PDV · Vikings Bar',
        loadComponent: () => import('./features/pdv/pdv-mesas.component').then((m) => m.PdvMesasComponent),
      },
      {
        path: 'pdv/contas/:id',
        title: 'Comanda · Vikings Bar',
        loadComponent: () => import('./features/pdv/pdv-conta.component').then((m) => m.PdvContaComponent),
      },
      {
        path: 'clientes',
        title: 'Clientes · Vikings Bar',
        loadComponent: () => import('./features/clientes/clientes.component').then((m) => m.ClientesComponent),
      },
      {
        path: 'produtos',
        title: 'Produtos · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: GESTORES },
        loadComponent: () => import('./features/produtos/produtos.component').then((m) => m.ProdutosComponent),
      },
      {
        path: 'insumos',
        title: 'Insumos · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: GESTORES },
        loadComponent: () => import('./features/insumos/insumos.component').then((m) => m.InsumosComponent),
      },
      {
        path: 'lotes-compra',
        title: 'Lotes de compra · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: GESTORES },
        loadComponent: () => import('./features/lotes/lotes.component').then((m) => m.LotesComponent),
      },
      {
        path: 'relatorios',
        title: 'Relatórios · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: GESTORES },
        loadComponent: () => import('./features/relatorios/relatorios.component').then((m) => m.RelatoriosComponent),
      },
      {
        path: 'usuarios',
        title: 'Usuários · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: ['ROLE_ADMIN'] },
        loadComponent: () => import('./features/usuarios/usuarios.component').then((m) => m.UsuariosComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
