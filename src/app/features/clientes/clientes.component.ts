import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, TemplateRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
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
import { MascaraInputDirective } from '../../shared/directives';
import { brl, formatarCpf, formatarTelefone, normalizar, telefoneValido } from '../../shared/utils/format';
import { cpfValidator, telefoneValidator } from '../../shared/utils/validators';
import { SaldoClienteDialogComponent } from './saldo-cliente-dialog.component';

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    MascaraInputDirective,
    ButtonComponent,
    CardComponent,
    DataTableComponent,
    PageHeaderComponent,
    SearchInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Membros" subtitle="Membros com conta no bar" icon="badge">
      @if (!formAberto()) {
        <app-button icon="person_add" (click)="abrirForm()">Novo Membro</app-button>
      }
    </app-page-header>

    @if (formAberto()) {
      <!-- scroll-mt-20 compensa o cabecalho fixo ao rolar ate o formulario -->
      <div #formBox class="mb-6 scroll-mt-20">
        <app-card [title]="editando() ? 'Editar cliente' : 'Novo cliente'">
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
              <input matInput appMascara="cpf" formControlName="cpf" placeholder="000.000.000-00" />
              @if (form.controls.cpf.hasError('cpf')) {
                <mat-error>CPF inválido</mat-error>
              } @else if (form.controls.cpf.hasError('required')) {
                <mat-error>Informe o CPF</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Telefone</mat-label>
              <input matInput appMascara="telefone" formControlName="telefone" inputmode="tel" placeholder="(00) 00000-0000" />
              @if (form.controls.telefone.hasError('telefone')) {
                <mat-error>Informe DDD + número (10 ou 11 dígitos)</mat-error>
              }
            </mat-form-field>
            <div class="flex justify-end gap-2 sm:col-span-3">
              <app-button variant="secondary" (click)="fecharForm()">Cancelar</app-button>
              <app-button type="submit" icon="save" [loading]="salvando()" [disabled]="form.invalid">Salvar</app-button>
            </div>
          </form>
        </app-card>
      </div>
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
      <span class="tabular-nums" [class]="c.saldoConta > 0 ? 'font-semibold text-emerald-300' : 'text-zinc-400'">{{ brl(c.saldoConta) }}</span>
    </ng-template>

    <ng-template #telefoneTpl let-c>
      @if (!c.telefone) {
        <span class="text-zinc-500">—</span>
      } @else if (telefoneValido(c.telefone)) {
        {{ formatarTelefone(c.telefone) }}
      } @else {
        <span class="inline-flex items-center gap-1 text-red-300" matTooltip="Telefone inválido: edite o cliente e corrija">
          <mat-icon class="!h-4 !w-4 !text-[16px]" aria-hidden="true">error</mat-icon>{{ c.telefone }}
          <span class="sr-only">(telefone inválido)</span>
        </span>
      }
    </ng-template>

    <ng-template #acoesTpl let-c>
      <app-button variant="ghost" size="sm" icon="account_balance_wallet" [ariaLabel]="'Saldo de ' + c.nome" matTooltip="Saldo e recarga" (click)="abrirSaldo(c)" />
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
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  protected readonly brl = brl;
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly telefoneValido = telefoneValido;
  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));

  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly carregando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Cliente | null>(null);
  protected readonly busca = signal('');

  private readonly formBox = viewChild<ElementRef<HTMLElement>>('formBox');
  private readonly saldoTpl = viewChild.required<TemplateRef<{ $implicit: Cliente }>>('saldoTpl');
  private readonly telefoneTpl = viewChild.required<TemplateRef<{ $implicit: Cliente }>>('telefoneTpl');

  protected readonly colunas = computed<DataTableColumn<Cliente>[]>(() => [
    { key: 'nome', header: 'Nome' },
    { key: 'cpf', header: 'CPF', cell: (c) => formatarCpf(c.cpf) },
    { key: 'telefone', header: 'Telefone', template: this.telefoneTpl() },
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
    telefone: ['', telefoneValidator],
  });

  ngOnInit(): void {
    this.carregar();
  }

  private carregar(): void {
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
    this.form.reset({ nome: c?.nome ?? '', cpf: c?.cpf ?? '', telefone: c?.telefone ?? '' });
    if (c?.telefone) this.form.controls.telefone.markAsTouched(); // mostra logo se o telefone salvo for invalido
    this.formAberto.set(true);
    // o formulario fica no topo da pagina: sem isto, editar uma linha rolada parece nao fazer nada
    afterNextRender(() => this.mostrarForm(), { injector: this.injector });
  }

  /** Rola ate o formulario recem-aberto e foca o primeiro campo. */
  private mostrarForm(): void {
    const el = this.formBox()?.nativeElement;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.querySelector('input')?.focus({ preventScroll: true });
  }

  abrirSaldo(c: Cliente): void {
    this.dialog
      .open<SaldoClienteDialogComponent, Cliente, Cliente>(SaldoClienteDialogComponent, {
        data: c,
        width: '560px',
        maxWidth: 'calc(100vw - 32px)',
      })
      .afterClosed()
      .subscribe(() => this.carregar());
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
