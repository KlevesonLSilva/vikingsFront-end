import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { ClienteApi } from '../../core/http/cadastros-api.service';
import { Cliente } from '../../core/models/cadastros.model';
import { Conta, TipoConta } from '../../core/models/conta.model';
import { ButtonComponent } from '../../shared/components';
import { formatarCpf, normalizar } from '../../shared/utils/format';
import { PdvStore } from './pdv.store';

@Component({
  selector: 'app-abrir-conta-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatFormFieldModule, MatIconModule, MatInputModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6">
      <h2 class="mb-4 text-lg font-semibold text-zinc-50">Abrir conta</h2>

      <div class="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de conta">
        @for (t of tipos; track t.valor) {
          <button type="button" role="radio" [attr.aria-checked]="tipo() === t.valor"
            class="flex items-center justify-center gap-2 rounded-lg border px-3 py-3 font-medium transition-colors"
            [class]="tipo() === t.valor ? 'border-brand-400 bg-brand-400/15 text-brand-300' : 'border-surface-border text-zinc-300 hover:border-zinc-500'"
            (click)="tipo.set(t.valor)">
            <mat-icon>{{ t.icone }}</mat-icon>{{ t.label }}
          </button>
        }
      </div>

      @if (tipo() === 'TEMPORARIA') {
        <mat-form-field appearance="outline" class="w-full">
          <mat-label>Identificação</mat-label>
          <input matInput cdkFocusInitial [ngModel]="mesa()" (ngModelChange)="mesa.set($event)" (keydown.enter)="confirmar()"
            maxlength="40" placeholder="Ex.: Mesa 04, Balcão, Varanda 2" />
        </mat-form-field>
      } @else {
        <mat-form-field appearance="outline" class="w-full" subscriptSizing="dynamic">
          <mat-label>Buscar cliente (nome ou CPF)</mat-label>
          <input matInput [ngModel]="busca()" (ngModelChange)="busca.set($event)" />
          <mat-icon matSuffix class="mx-2">search</mat-icon>
        </mat-form-field>
        <ul class="my-3 max-h-56 overflow-y-auto rounded-lg border border-surface-border" role="listbox" aria-label="Clientes">
          @for (c of clientesFiltrados(); track c.id) {
            <li role="option" [attr.aria-selected]="clienteId() === c.id">
              <button type="button" class="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-white/5"
                [class]="clienteId() === c.id ? '!bg-brand-400/15 text-brand-300' : 'text-zinc-200'"
                (click)="clienteId.set(c.id)">
                <span class="font-medium">{{ c.nome }}</span>
                @if (contaDe(c.id); as existente) {
                  <span class="rounded-full bg-brand-400/15 px-2 py-0.5 text-xs font-medium text-brand-300">
                    {{ existente.status === 'ABERTA' ? 'Conta aberta' : 'Aguardando pagamento' }}
                  </span>
                } @else {
                  <span class="text-xs text-zinc-400">{{ cpf(c.cpf) }}</span>
                }
              </button>
            </li>
          } @empty {
            <li class="px-3 py-4 text-center text-sm text-zinc-500">Nenhum cliente encontrado.</li>
          }
        </ul>
        @if (contaExistente(); as existente) {
          <p class="mb-4 rounded-lg border border-brand-400/40 bg-brand-400/10 px-3 py-2.5 text-sm text-brand-200" role="alert">
            {{ existente.clienteNome }} já tem uma conta
            {{ existente.status === 'ABERTA' ? 'aberta' : 'aguardando pagamento' }}. Não é possível abrir outra.
          </p>
        } @else {
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Mesa (opcional)</mat-label>
            <input matInput [ngModel]="mesa()" (ngModelChange)="mesa.set($event)" maxlength="40" />
          </mat-form-field>
        }
      }

      <div class="flex justify-end gap-2">
        <app-button variant="secondary" (click)="ref.close()">Cancelar</app-button>
        @if (contaExistente(); as existente) {
          <app-button icon="arrow_forward" (click)="ref.close(existente)">Ir para a conta</app-button>
        } @else {
          <app-button icon="check" [disabled]="!valido()" [loading]="salvando()" (click)="confirmar()">Abrir conta</app-button>
        }
      </div>
    </div>
  `,
})
export class AbrirContaDialogComponent implements OnInit {
  protected readonly ref = inject<MatDialogRef<AbrirContaDialogComponent, Conta>>(MatDialogRef);
  private readonly store = inject(PdvStore);
  private readonly clienteApi = inject(ClienteApi);

  protected readonly tipos: { valor: TipoConta; label: string; icone: string }[] = [
    { valor: 'TEMPORARIA', label: 'Mesa', icone: 'table_restaurant' },
    { valor: 'MEMBRO', label: 'Membro', icone: 'badge' },
  ];
  protected readonly cpf = formatarCpf;

  protected readonly tipo = signal<TipoConta>('TEMPORARIA');
  protected readonly mesa = signal('');
  protected readonly busca = signal('');
  protected readonly clienteId = signal<number | null>(null);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly salvando = signal(false);

  protected readonly clientesFiltrados = computed(() => {
    const t = normalizar(this.busca().trim());
    const d = t.replace(/\D/g, '');
    return this.clientes().filter((c) => !t || normalizar(c.nome).includes(t) || (d && c.cpf.includes(d)));
  });

  protected readonly valido = computed(() =>
    this.tipo() === 'TEMPORARIA' ? this.mesa().trim().length > 0 : this.clienteId() !== null,
  );

  /** Conta em andamento (aberta ou aguardando pagamento) de cada membro: ele não pode ter duas. */
  private readonly contasPorCliente = computed(() => {
    const mapa = new Map<number, Conta>();
    for (const c of [...this.store.fechadas(), ...this.store.abertas()]) {
      if (c.clienteId !== null) mapa.set(c.clienteId, c);
    }
    return mapa;
  });

  /** Conta em andamento do membro selecionado, se houver. */
  protected readonly contaExistente = computed(() => {
    const id = this.clienteId();
    return this.tipo() === 'MEMBRO' && id !== null ? (this.contasPorCliente().get(id) ?? null) : null;
  });

  protected contaDe(clienteId: number): Conta | null {
    return this.contasPorCliente().get(clienteId) ?? null;
  }

  ngOnInit(): void {
    this.clienteApi.listar().subscribe((l) => this.clientes.set(l));
    // Lista atualizada: outro terminal pode ter aberto/fechado uma conta do membro
    this.store.carregarContas();
  }

  confirmar(): void {
    if (!this.valido() || this.contaExistente()) return;
    this.salvando.set(true);
    const membro = this.tipo() === 'MEMBRO';
    this.store
      .abrir({ tipo: this.tipo(), identificacaoMesa: this.mesa().trim() || null, clienteId: membro ? this.clienteId() : null })
      .subscribe({
        next: (c) => this.ref.close(c),
        error: () => this.salvando.set(false),
      });
  }
}
