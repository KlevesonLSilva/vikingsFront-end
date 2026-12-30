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
        path: 'pdv/venda-direta',
        title: 'Venda direta · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: ['ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'] },
        loadComponent: () => import('./features/pdv/venda-direta.component').then((m) => m.VendaDiretaComponent),
      },
      {
        path: 'pdv/contas/:id',
        title: 'Comanda · Vikings Bar',
        loadComponent: () => import('./features/pdv/pdv-conta.component').then((m) => m.PdvContaComponent),
      },
      {
        path: 'contas',
        title: 'Contas fechadas · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: ['ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA'] },
        loadComponent: () => import('./features/contas/contas-fechadas.component').then((m) => m.ContasFechadasComponent),
      },
      {
        path: 'estoque',
        title: 'Estoque · Vikings Bar',
        loadComponent: () => import('./features/estoque/estoque.component').then((m) => m.EstoqueComponent),
      },
      {
        path: 'clientes',
        title: 'Clientes · Vikings Bar',
        loadComponent: () => import('./features/clientes/clientes.component').then((m) => m.ClientesComponent),
      },
      {
        // Produtos e insumos foram unificados na tela de Estoque (cadastro unico de itens)
        path: 'produtos',
        pathMatch: 'full',
        redirectTo: 'estoque',
      },
      {
        // A antiga tela de Insumos foi unificada com a de Estoque
        path: 'insumos',
        pathMatch: 'full',
        redirectTo: 'estoque',
      },
      {
        path: 'compras',
        title: 'Compras · Vikings Bar',
        canActivate: [roleGuard],
        data: { roles: GESTORES },
        loadComponent: () => import('./features/compras/compras.component').then((m) => m.ComprasComponent),
      },
      {
        path: 'lotes-compra',
        pathMatch: 'full',
        redirectTo: 'compras',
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
