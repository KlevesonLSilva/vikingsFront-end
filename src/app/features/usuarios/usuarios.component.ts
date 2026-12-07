import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { PERFIL_LABEL, Perfil, Usuario } from '../../core/models/usuario.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  ButtonComponent,
  CardComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
} from '../../shared/components';
import { UsuarioApiService } from './usuario-api.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatTooltipModule,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Usuários" subtitle="Equipe com acesso ao sistema" icon="group">
      <app-button [icon]="formAberto() ? 'close' : 'person_add'" [variant]="formAberto() ? 'secondary' : 'primary'" (click)="alternarForm()">
        {{ formAberto() ? 'Cancelar' : 'Novo usuário' }}
      </app-button>
    </app-page-header>

    @if (formAberto()) {
      <app-card class="mb-6" title="Novo usuário">
        <form [formGroup]="form" (ngSubmit)="salvar()" class="grid gap-x-4 sm:grid-cols-2">
          <mat-form-field appearance="outline">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Login</mat-label>
            <input matInput formControlName="login" autocapitalize="none" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Senha</mat-label>
            <input matInput type="password" formControlName="senha" autocomplete="new-password" />
            <mat-hint>Mínimo de 6 caracteres</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Perfil</mat-label>
            <mat-select formControlName="perfil">
              @for (p of perfis; track p) {
                <mat-option [value]="p">{{ perfilLabel[p] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <div class="flex justify-end sm:col-span-2">
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
          </div>
        </form>
      </app-card>
    }

    @if (trocandoSenha(); as alvo) {
      <app-card class="mb-6" [title]="'Nova senha para ' + alvo.nome">
        <form (ngSubmit)="salvarSenha(alvo)" class="grid gap-x-4 sm:grid-cols-2">
          <mat-form-field appearance="outline">
            <mat-label>Nova senha</mat-label>
            <input matInput type="password" [formControl]="novaSenha" autocomplete="new-password" />
            <mat-hint>Mínimo de 8 caracteres</mat-hint>
          </mat-form-field>
          <div class="flex items-center justify-end gap-2">
            <app-button variant="secondary" (click)="trocandoSenha.set(null)">Cancelar</app-button>
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="novaSenha.invalid">Salvar senha</app-button>
          </div>
        </form>
      </app-card>
    }

    <app-data-table
      [data]="usuarios()"
      [columns]="colunas()"
      [actions]="acoesTpl"
      [loading]="carregando()"
      emptyMessage="Nenhum usuário cadastrado."
    />

    <ng-template #statusTpl let-u>
      <span
        class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
        [class]="u.ativo ? 'bg-emerald-500/15 text-emerald-300' : 'bg-zinc-700/50 text-zinc-400'"
      >
        {{ u.ativo ? 'Ativo' : 'Inativo' }}
      </span>
    </ng-template>

    <ng-template #acoesTpl let-u>
      <app-button
        variant="ghost"
        size="sm"
        icon="key"
        [ariaLabel]="'Alterar senha de ' + u.nome"
        matTooltip="Alterar senha"
        (click)="abrirTrocaSenha(u)"
      />
      <app-button
        variant="ghost"
        size="sm"
        [icon]="u.ativo ? 'person_off' : 'person_check'"
        [ariaLabel]="(u.ativo ? 'Desativar ' : 'Reativar ') + u.nome"
        [matTooltip]="u.ativo ? 'Desativar' : 'Reativar'"
        (click)="alternarAtivo(u)"
      />
    </ng-template>
  `,
})
export class UsuariosComponent implements OnInit {
  private readonly api = inject(UsuarioApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly perfis: Perfil[] = ['ROLE_ADMIN', 'ROLE_GERENTE', 'ROLE_CAIXA', 'ROLE_GARCOM'];
  protected readonly perfilLabel = PERFIL_LABEL;

  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly formAberto = signal(false);

  private readonly statusTpl = viewChild.required<TemplateRef<{ $implicit: Usuario }>>('statusTpl');

  protected readonly colunas = computed<DataTableColumn<Usuario>[]>(() => [
    { key: 'nome', header: 'Nome' },
    { key: 'login', header: 'Login' },
    { key: 'perfil', header: 'Perfil', cell: (u) => PERFIL_LABEL[u.perfil] },
    { key: 'ativo', header: 'Status', template: this.statusTpl() },
  ]);

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    login: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(60)]],
    senha: ['', [Validators.required, Validators.minLength(6)]],
    perfil: ['ROLE_GARCOM' as Perfil, Validators.required],
  });

  protected readonly trocandoSenha = signal<Usuario | null>(null);
  protected readonly novaSenha = this.fb.control('', [Validators.required, Validators.minLength(8), Validators.maxLength(100)]);

  abrirTrocaSenha(u: Usuario): void {
    this.novaSenha.reset();
    this.trocandoSenha.set(u);
  }

  salvarSenha(u: Usuario): void {
    if (this.novaSenha.invalid) return;
    this.salvando.set(true);
    this.api.atualizar(u.id, { nome: u.nome, perfil: u.perfil, ativo: u.ativo, senha: this.novaSenha.value }).subscribe({
      next: () => {
        this.toast.success(`Senha de ${u.nome} alterada.`);
        this.salvando.set(false);
        this.trocandoSenha.set(null);
      },
      error: () => this.salvando.set(false),
    });
  }

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.api.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  alternarForm(): void {
    this.formAberto.update((v) => !v);
    this.form.reset();
  }

  salvar(): void {
    if (this.form.invalid) return;
    this.salvando.set(true);
    this.api.criar(this.form.getRawValue()).subscribe({
      next: (u) => {
        this.usuarios.update((lista) => [...lista, u]);
        this.toast.success(`Usuário ${u.nome} criado.`);
        this.salvando.set(false);
        this.alternarForm();
      },
      error: () => this.salvando.set(false),
    });
  }

  alternarAtivo(u: Usuario): void {
    const ativar = !u.ativo;
    this.confirm
      .ask({
        titulo: ativar ? 'Reativar usuário' : 'Desativar usuário',
        mensagem: ativar
          ? `${u.nome} voltará a ter acesso ao sistema.`
          : `${u.nome} não poderá mais entrar no sistema.`,
        textoConfirmar: ativar ? 'Reativar' : 'Desativar',
        perigo: !ativar,
      })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.atualizar(u.id, { nome: u.nome, perfil: u.perfil, ativo: ativar }).subscribe((atualizado) => {
          this.usuarios.update((lista) => lista.map((x) => (x.id === atualizado.id ? atualizado : x)));
          this.toast.success(`Usuário ${ativar ? 'reativado' : 'desativado'}.`);
        });
      });
  }
}
