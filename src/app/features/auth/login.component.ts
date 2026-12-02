import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/toast/toast.service';
import { ButtonComponent } from '../../shared/components';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatIconModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen items-center justify-center bg-surface-base px-4 py-10">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex flex-col items-center text-center">
          <span class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-400 text-zinc-950 shadow-lg shadow-brand-500/30">
            <mat-icon class="!h-9 !w-9 !text-[36px]">sports_bar</mat-icon>
          </span>
          <h1 class="text-3xl font-bold tracking-tight text-zinc-50">Vikings <span class="text-brand-400">Bar</span></h1>
          <p class="mt-1 text-sm text-zinc-400">Entre com suas credenciais para continuar</p>
        </div>

        <form
          [formGroup]="form"
          (ngSubmit)="entrar()"
          class="rounded-2xl border border-surface-border bg-surface p-6 shadow-xl shadow-black/30"
        >
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Login</mat-label>
            <input matInput formControlName="login" autocomplete="username" autocapitalize="none" />
            <mat-icon matPrefix class="mx-2">person</mat-icon>
            @if (form.controls.login.hasError('required')) {
              <mat-error>Informe o login</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Senha</mat-label>
            <input
              matInput
              formControlName="senha"
              [type]="mostrarSenha() ? 'text' : 'password'"
              autocomplete="current-password"
            />
            <mat-icon matPrefix class="mx-2">lock</mat-icon>
            <button
              matSuffix
              type="button"
              class="mx-2 flex rounded p-1 text-zinc-400 hover:text-zinc-100"
              [attr.aria-label]="mostrarSenha() ? 'Ocultar senha' : 'Mostrar senha'"
              (click)="mostrarSenha.set(!mostrarSenha())"
            >
              <mat-icon>{{ mostrarSenha() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (form.controls.senha.hasError('required')) {
              <mat-error>Informe a senha</mat-error>
            }
          </mat-form-field>

          <app-button type="submit" size="lg" icon="login" [fullWidth]="true" [loading]="carregando()" class="mt-2">
            Entrar
          </app-button>
        </form>
      </div>
    </main>
  `,
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Preenchido via query param (?returnUrl=...) graças ao withComponentInputBinding. */
  readonly returnUrl = input<string>();

  protected readonly carregando = signal(false);
  protected readonly mostrarSenha = signal(false);

  protected readonly form = this.fb.group({
    login: ['', Validators.required],
    senha: ['', Validators.required],
  });

  entrar(): void {
    if (this.form.invalid || this.carregando()) {
      this.form.markAllAsTouched();
      return;
    }
    this.carregando.set(true);
    const { login, senha } = this.form.getRawValue();

    // Erros (401, sem conexao...) ja sao exibidos pelo errorInterceptor via ToastService
    this.auth.login(login, senha).subscribe({
      next: (res) => {
        this.toast.success(`Bem-vindo(a), ${res.usuario.nome}!`);
        const destino = this.returnUrl();
        this.router.navigateByUrl(destino && destino.startsWith('/') ? destino : '/inicio');
      },
      error: () => this.carregando.set(false),
    });
  }
}
