import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { ContaApi } from '../../core/http/conta-api.service';
import { Conta } from '../../core/models/conta.model';
import { PERFIL_LABEL } from '../../core/models/usuario.model';
import { ButtonComponent, CardComponent, PageHeaderComponent, StatCardComponent } from '../../shared/components';
import { brl } from '../../shared/utils/format';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [RouterLink, ButtonComponent, PageHeaderComponent, CardComponent, StatCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      [title]="'Olá, ' + (auth.usuario()?.nome ?? '')"
      subtitle="Painel inicial do Vikings Bar"
      icon="waving_hand"
    >
      <a routerLink="/pdv"><app-button icon="point_of_sale" size="lg">Ir para o PDV</app-button></a>
    </app-page-header>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <app-stat-card label="Seu perfil" [value]="perfil()" icon="badge" />
      <app-stat-card label="Contas abertas" [value]="abertas().length" icon="table_restaurant" [hint]="'Em consumo: ' + emConsumo()" />
      <app-stat-card label="Aguardando pagamento" [value]="fechadas().length" icon="hourglass_top" [hint]="'A receber: ' + aReceber()" />
    </div>

    @if (gestor()) {
      <app-card class="mt-6" title="Resultado do mês" subtitle="DRE, receita × custo, perdas e ranking de produtos">
        <a routerLink="/relatorios"><app-button variant="secondary" icon="insights">Abrir relatórios</app-button></a>
      </app-card>
    }
  `,
})
export class InicioComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly contaApi = inject(ContaApi);

  protected readonly abertas = signal<Conta[]>([]);
  protected readonly fechadas = signal<Conta[]>([]);

  protected readonly gestor = computed(() => this.auth.temPerfil('ROLE_ADMIN', 'ROLE_GERENTE'));

  protected readonly perfil = computed(() => {
    const p = this.auth.perfil();
    return p ? PERFIL_LABEL[p] : '—';
  });
  protected readonly emConsumo = computed(() => brl(this.abertas().reduce((s, c) => s + c.totalVenda, 0)));
  protected readonly aReceber = computed(() => brl(this.fechadas().reduce((s, c) => s + c.saldoRestante, 0)));

  ngOnInit(): void {
    this.contaApi.listar('ABERTA').subscribe((l) => this.abertas.set(l));
    this.contaApi.listar('FECHADA').subscribe((l) => this.fechadas.set(l));
  }
}
