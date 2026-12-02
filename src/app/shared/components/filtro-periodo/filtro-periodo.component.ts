import { ChangeDetectionStrategy, Component, OnInit, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

import { PeriodoFiltro, PresetPeriodo, calcularPeriodo, isoLocal } from '../../utils/periodo';
import { ButtonComponent } from '../button/button.component';

/**
 * Filtro de periodo em uma linha: atalhos (hoje, 7 dias, 30 dias, este mes, mes passado, [tudo])
 * + intervalo De/Ate. Emite (mudou) a cada escolha.
 * <app-filtro-periodo [inicial]="'30d'" [comTudo]="true" (mudou)="periodo.set($event)" />
 */
@Component({
  selector: 'app-filtro-periodo',
  standalone: true,
  imports: [FormsModule, MatIconModule, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Período">
      @for (p of presets(); track p.id) {
        <button type="button" class="flex items-center gap-1 rounded-full border px-4 py-1.5 text-sm transition-colors"
          [class]="preset() === p.id ? 'border-brand-400 bg-brand-400/15 font-semibold text-brand-300' : 'border-surface-border text-zinc-300 hover:bg-white/5'"
          [attr.aria-pressed]="preset() === p.id" (click)="escolher(p.id)">
          @if (preset() === p.id) { <mat-icon class="!h-4 !w-4 !text-[16px]">check</mat-icon> }
          {{ p.label }}
        </button>
      }
      <span class="mx-1 hidden h-6 w-px bg-surface-border sm:block" aria-hidden="true"></span>
      <label class="flex items-center gap-2 text-sm text-zinc-400">
        De <input type="date" class="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-zinc-100 focus:border-brand-400 focus:outline-none"
          [ngModel]="de()" (ngModelChange)="de.set($event)" [max]="ate() || hoje" />
      </label>
      <label class="flex items-center gap-2 text-sm text-zinc-400">
        até <input type="date" class="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-zinc-100 focus:border-brand-400 focus:outline-none"
          [ngModel]="ate()" (ngModelChange)="ate.set($event)" [min]="de()" [max]="hoje" />
      </label>
      <app-button variant="secondary" size="sm" icon="filter_alt" [disabled]="!customValido()" (click)="aplicarCustom()">Aplicar</app-button>
    </div>
  `,
})
export class FiltroPeriodoComponent implements OnInit {
  readonly inicial = input<PresetPeriodo>('mes');
  /** Inclui o atalho "Tudo" (sem limite de datas). */
  readonly comTudo = input(false);
  readonly mudou = output<PeriodoFiltro>();

  protected readonly hoje = isoLocal(new Date());
  protected readonly preset = signal<PresetPeriodo>('mes');
  protected readonly de = signal('');
  protected readonly ate = signal('');

  protected readonly presets = computed(() => {
    const base: { id: PresetPeriodo; label: string }[] = [
      { id: 'hoje', label: 'Hoje' },
      { id: '7d', label: '7 dias' },
      { id: '30d', label: '30 dias' },
      { id: 'mes', label: 'Este mês' },
      { id: 'mes-anterior', label: 'Mês passado' },
    ];
    return this.comTudo() ? [...base, { id: 'tudo' as PresetPeriodo, label: 'Tudo' }] : base;
  });

  protected readonly customValido = computed(() => !!this.de() && !!this.ate() && this.de() <= this.ate());

  ngOnInit(): void {
    this.sincronizar(calcularPeriodo(this.inicial()));
  }

  escolher(p: PresetPeriodo): void {
    const periodo = calcularPeriodo(p);
    this.sincronizar(periodo);
    this.mudou.emit(periodo);
  }

  aplicarCustom(): void {
    if (!this.customValido()) return;
    this.preset.set('custom');
    this.mudou.emit({ preset: 'custom', de: this.de(), ate: this.ate() });
  }

  private sincronizar(p: PeriodoFiltro): void {
    this.preset.set(p.preset);
    this.de.set(p.de ?? '');
    this.ate.set(p.ate ?? '');
  }
}
