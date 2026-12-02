import { Injectable, signal } from '@angular/core';

export type ToastTipo = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  tipo: ToastTipo;
  mensagem: string;
  titulo?: string;
}

const DURACAO_PADRAO: Record<ToastTipo, number> = {
  success: 3000,
  info: 4000,
  warning: 5000,
  error: 6000,
};

const MAX_VISIVEIS = 4;

/** Notificacoes rapidas e nao intrusivas, empilhadas no canto da tela. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly _toasts = signal<Toast[]>([]);

  readonly toasts = this._toasts.asReadonly();

  success(mensagem: string, titulo?: string): void {
    this.show('success', mensagem, titulo);
  }

  error(mensagem: string, titulo?: string): void {
    this.show('error', mensagem, titulo);
  }

  warning(mensagem: string, titulo?: string): void {
    this.show('warning', mensagem, titulo);
  }

  info(mensagem: string, titulo?: string): void {
    this.show('info', mensagem, titulo);
  }

  show(tipo: ToastTipo, mensagem: string, titulo?: string, duracaoMs = DURACAO_PADRAO[tipo]): void {
    // Evita duplicar a mesma mensagem ja visivel (ex.: varias requisicoes falhando juntas)
    if (this._toasts().some((t) => t.tipo === tipo && t.mensagem === mensagem)) return;

    const toast: Toast = { id: ++this.seq, tipo, mensagem, titulo };
    this._toasts.update((lista) => [...lista, toast].slice(-MAX_VISIVEIS));
    this.timers.set(toast.id, setTimeout(() => this.dismiss(toast.id), duracaoMs));
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this._toasts.update((lista) => lista.filter((t) => t.id !== id));
  }
}
