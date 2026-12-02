import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Perfil } from '../models/usuario.model';
import { ToastService } from '../toast/toast.service';
import { AuthService } from './auth.service';

/** Exige usuario autenticado; senao redireciona ao login guardando a rota desejada. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.isAutenticado()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Impede acessar /login quando ja autenticado. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAutenticado() ? inject(Router).createUrlTree(['/']) : true;
};

/** Protege rotas administrativas. Uso: data: { roles: ['ROLE_ADMIN', ...] } */
export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const roles = (route.data?.['roles'] ?? []) as Perfil[];
  if (roles.length === 0 || auth.temPerfil(...roles)) return true;

  inject(ToastService).warning('Você não tem permissão para acessar esta área.');
  return inject(Router).createUrlTree(['/inicio']);
};
