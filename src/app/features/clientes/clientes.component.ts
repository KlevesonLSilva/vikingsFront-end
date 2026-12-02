import { ChangeDetectionStrategy, Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ClienteApi } from '../../core/http/cadastros-api.service';
import { Cliente } from '../../core/models/cadastros.model';
import { ToastService } from '../../core/toast/toast.service';
import {
  ButtonComponent,
  CardComponent,
  ConfirmDialogService,
  DataTableColumn,
  DataTableComponent,
  PageHeaderComponent,
  SearchInputComponent,
} from '../../shared/components';
import { brl, formatarCpf, normalizar } from '../../shared/utils/format';
import { cpfValidator } from '../../shared/utils/validators';

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    PageHeaderComponent,
    SearchInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Clientes membros" subtitle="Clientes com conta no bar" icon="badge">
      @if (!formAberto()) {
        <app-button icon="person_add" (click)="abrirForm()">Novo cliente</app-button>
      }
    </app-page-header>

    @if (formAberto()) {
      <app-card class="mb-6" [title]="editando() ? 'Editar cliente' : 'Novo cliente'">
        <form [formGroup]="form" (ngSubmit)="salvar()" class="grid gap-x-4 sm:grid-cols-3">
          <mat-form-field appearance="outline">
            <mat-label>Nome</mat-label>
            <input matInput formControlName="nome" />
            @if (form.controls.nome.hasError('required')) {
              <mat-error>Informe o nome</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>CPF</mat-label>
            <input matInput formControlName="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" (blur)="formatarCpfDigitado()" />
            @if (form.controls.cpf.hasError('cpf')) {
              <mat-error>CPF inválido</mat-error>
            } @else if (form.controls.cpf.hasError('required')) {
              <mat-error>Informe o CPF</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Telefone</mat-label>
            <input matInput formControlName="telefone" inputmode="tel" placeholder="(00) 00000-0000" />
          </mat-form-field>
          <div class="flex justify-end gap-2 sm:col-span-3">
            <app-button variant="secondary" (click)="fecharForm()">Cancelar</app-button>
            <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
          </div>
        </form>
      </app-card>
    }

    <app-search-input class="mb-4 max-w-sm" placeholder="Buscar por nome, CPF ou telefone" [(value)]="busca" />

    <app-data-table
      [data]="filtrados()"
      [columns]="colunas()"
      [actions]="acoesTpl"
      [loading]="carregando()"
      emptyMessage="Nenhum cliente encontrado."
    />

    <ng-template #saldoTpl let-c>
      <span [class]="c.saldoConta < 0 ? 'font-semibold text-red-300' : c.saldoConta > 0 ? 'text-emerald-300' : 'text-zinc-400'">
        {{ brl(c.saldoConta) }}
      </span>
    </ng-template>

    <ng-template #acoesTpl let-c>
      <app-button variant="ghost" size="sm" icon="edit" [ariaLabel]="'Editar ' + c.nome" matTooltip="Editar" (click)="abrirForm(c)" />
      @if (gestor()) {
        <app-button variant="ghost" size="sm" icon="delete" [ariaLabel]="'Excluir ' + c.nome" matTooltip="Excluir" (click)="excluir(c)" />
      }
    </ng-template>
  `,
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(ClienteApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly brl = brl;
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));

  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Cliente | null>(null);
  protected readonly busca = signal('');

  private readonly saldoTpl = viewChild.required<TemplateRef<{ $implicit: Cliente }>>('saldoTpl');

  protected readonly colunas = computed<DataTableColumn<Cliente>[]>(() => [
    { key: 'nome', header: 'Nome' },
    { key: 'cpf', header: 'CPF', cell: (c) => formatarCpf(c.cpf) },
    { key: 'telefone', header: 'Telefone' },
    { key: 'saldoConta', header: 'Saldo', align: 'right', template: this.saldoTpl() },
  ]);

  protected readonly filtrados = computed(() => {
    const termo = normalizar(this.busca().trim());
    const digitos = termo.replace(/\D/g, '');
    if (!termo) return this.clientes();
    return this.clientes().filter(
      (c) =>
        normalizar(c.nome).includes(termo) ||
        (digitos && (c.cpf.includes(digitos) || (c.telefone ?? '').replace(/\D/g, '').includes(digitos))),
    );
  });

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(120)]],
    cpf: ['', [Validators.required, cpfValidator]],
    telefone: ['', Validators.maxLength(20)],
  });

  ngOnInit(): void {
    this.carregando.set(true);
    this.api.listar().subscribe({
      next: (l) => {
        this.clientes.set(l);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  abrirForm(c?: Cliente): void {
    this.editando.set(c ?? null);
    this.form.reset({ nome: c?.nome ?? '', cpf: formatarCpf(c?.cpf), telefone: c?.telefone ?? '' });
    this.formAberto.set(true);
  }

  formatarCpfDigitado(): void {
    const c = this.form.controls.cpf;
    c.setValue(formatarCpf(c.value));
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  salvar(): void {
    if (this.form.invalid) return;
    this.salvando.set(true);
    const req = this.form.getRawValue();
    const atual = this.editando();
    const op = atual ? this.api.atualizar(atual.id, req) : this.api.criar(req);
    op.subscribe({
      next: (salvo) => {
        this.clientes.update((l) =>
          (atual ? l.map((x) => (x.id === salvo.id ? salvo : x)) : [...l, salvo]).sort((a, b) =>
            a.nome.localeCompare(b.nome),
          ),
        );
        this.toast.success(`Cliente ${salvo.nome} ${atual ? 'atualizado' : 'cadastrado'}.`);
        this.salvando.set(false);
        this.fecharForm();
      },
      error: () => this.salvando.set(false),
    });
  }

  excluir(c: Cliente): void {
    this.confirm
      .ask({ titulo: 'Excluir cliente', mensagem: `Excluir ${c.nome}? Esta ação não pode ser desfeita.`, textoConfirmar: 'Excluir', perigo: true })
      .subscribe((ok) => {
        if (!ok) return;
        this.api.excluir(c.id).subscribe(() => {
          this.clientes.update((l) => l.filter((x) => x.id !== c.id));
          this.toast.success('Cliente excluído.');
        });
      });
  }
}
