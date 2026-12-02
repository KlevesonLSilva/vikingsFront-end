import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { LoginResponse, Perfil, Usuario } from '../models/usuario.model';

interface Sessao {
  token: string;
  expiraEm: string;
  usuario: Usuario;
}

const STORAGE_KEY = 'vikings.sessao';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessao = signal<Sessao | null>(this.carregarSessao());

  readonly usuario = computed(() => this.sessao()?.usuario ?? null);
  readonly perfil = computed(() => this.usuario()?.perfil ?? null);

  login(login: string, senha: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, { login, senha })
      .pipe(
        tap((res) => {
          const s: Sessao = { token: res.token, expiraEm: res.expiraEm, usuario: res.usuario };
          this.salvarSessao(s);
          this.sessao.set(s);
        }),
      );
  }

  logout(redirecionar = true): void {
    this.salvarSessao(null);
    this.sessao.set(null);
    if (redirecionar) {
      this.router.navigate(['/login']);
    }
  }

  /** Token valido (nao expirado) ou null. */
  token(): string | null {
    const s = this.sessao();
    if (!s) return null;
    if (new Date(s.expiraEm).getTime() <= Date.now()) {
      this.logout(false);
      return null;
    }
    return s.token;
  }

  isAutenticado(): boolean {
    return this.token() !== null;
  }

  temPerfil(...perfis: Perfil[]): boolean {
    const p = this.perfil();
    return p !== null && perfis.includes(p);
  }

  private carregarSessao(): Sessao | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Sessao) : null;
    } catch {
      return null;
    }
  }

  private salvarSessao(s: Sessao | null): void {
    try {
      if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* armazenamento indisponivel: sessao fica so em memoria */
    }
  }
}
