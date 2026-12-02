import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { PERFIL_LABEL } from '../../core/models/usuario.model';
import { CardComponent, PageHeaderComponent, StatCardComponent } from '../../shared/components';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [PageHeaderComponent, CardComponent, StatCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      [title]="'Olá, ' + (auth.usuario()?.nome ?? '')"
      subtitle="Painel inicial do Vikings Bar"
      icon="waving_hand"
    />

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <app-stat-card label="Seu perfil" [value]="perfil()" icon="badge" />
      <app-stat-card label="Contas abertas" value="—" icon="table_restaurant" hint="Disponível na Fase 3" />
      <app-stat-card label="Faturamento do dia" value="—" icon="payments" hint="Disponível na Fase 5" />
    </div>

    <app-card class="mt-6" title="Próximos módulos">
      <ul class="list-inside list-disc space-y-1 text-sm text-zinc-300">
        <li>Cadastros: clientes, insumos, lotes de compra, produtos e ficha técnica</li>
        <li>Contas e comandas com baixa automática de estoque</li>
        <li>PDV e fechamento de contas</li>
        <li>DRE e dashboards gerenciais</li>
      </ul>
    </app-card>
  `,
})
export class InicioComponent {
  protected readonly auth = inject(AuthService);
  protected readonly perfil = computed(() => {
    const p = this.auth.perfil();
    return p ? PERFIL_LABEL[p] : '—';
  });
}
