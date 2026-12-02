import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { ToastService, ToastTipo } from './toast.service';

const ESTILO: Record<ToastTipo, { icone: string; classes: string }> = {
  success: { icone: 'check_circle', classes: 'border-emerald-500 text-emerald-300' },
  error: { icone: 'error', classes: 'border-red-500 text-red-300' },
  warning: { icone: 'warning', classes: 'border-brand-400 text-brand-300' },
  info: { icone: 'info', classes: 'border-sky-500 text-sky-300' },
};

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed inset-x-4 top-4 z-[1100] flex flex-col items-end gap-2 sm:left-auto sm:w-96 lg:bottom-4 lg:top-auto"
      aria-live="polite"
      aria-atomic="false"
    >
      @for (t of toast.toasts(); track t.id) {
        <div
          class="toast pointer-events-auto flex w-full items-start gap-3 rounded-lg border-l-4 bg-surface-raised px-4 py-3 shadow-xl shadow-black/40"
          [class]="estilo[t.tipo].classes"
          [attr.role]="t.tipo === 'error' ? 'alert' : 'status'"
        >
          <mat-icon class="mt-0.5 shrink-0">{{ estilo[t.tipo].icone }}</mat-icon>
          <div class="min-w-0 flex-1">
            @if (t.titulo) {
              <p class="font-semibold text-zinc-50">{{ t.titulo }}</p>
            }
            <p class="break-words text-sm text-zinc-200">{{ t.mensagem }}</p>
          </div>
          <button
            type="button"
            class="-mr-1 rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
            aria-label="Fechar notificação"
            (click)="toast.dismiss(t.id)"
          >
            <mat-icon class="!h-5 !w-5 !text-[20px]">close</mat-icon>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast { animation: toast-in 180ms ease-out; }
    @keyframes toast-in {
      from { opacity: 0; transform: translateY(-8px); }
      to { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `,
})
export class ToastContainerComponent {
  protected readonly toast = inject(ToastService);
  protected readonly estilo = ESTILO;
}
