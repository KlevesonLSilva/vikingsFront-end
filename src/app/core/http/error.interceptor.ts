import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { ApiError } from '../models/usuario.model';
import { ToastService } from '../toast/toast.service';

/** Use `new HttpContext().set(SILENCIAR_ERRO, true)` para tratar o erro manualmente, sem toast. */
export const SILENCIAR_ERRO = new HttpContextToken<boolean>(() => false);

/** Captura erros HTTP globalmente e exibe via ToastService. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || req.context.get(SILENCIAR_ERRO)) {
        return throwError(() => err);
      }

      const api = err.error as Partial<ApiError> | null;
      const ehLogin = req.url.endsWith('/auth/login');

      switch (err.status) {
        case 0:
          toast.error('Não foi possível conectar ao servidor. Verifique sua conexão.');
          break;
        case 401:
          if (ehLogin) {
            toast.error(api?.mensagem ?? 'Login ou senha inválidos.');
          } else {
            toast.warning('Sua sessão expirou. Entre novamente.');
            auth.logout();
          }
          break;
        case 403:
          toast.warning(api?.mensagem ?? 'Você não tem permissão para esta operação.');
          break;
        case 400: {
          const detalhe = api?.campos?.map((c) => `${c.campo}: ${c.mensagem}`).join(' · ');
          toast.error(detalhe ? `${api?.mensagem ?? 'Dados inválidos.'} ${detalhe}` : (api?.mensagem ?? 'Dados inválidos.'));
          break;
        }
        default:
          toast.error(api?.mensagem ?? `Erro inesperado (${err.status}).`);
      }
      return throwError(() => err);
    }),
  );
};
