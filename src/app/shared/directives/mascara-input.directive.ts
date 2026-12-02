import { Directive, ElementRef, forwardRef, inject, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { aplicarPadrao } from '../utils/format';

export type TipoMascara = 'cpf' | 'telefone';

const PADROES: Record<TipoMascara, { max: number; padrao: (d: string) => string }> = {
  cpf: { max: 11, padrao: () => '000.000.000-00' },
  // fixo (10 digitos) ou celular (11)
  telefone: { max: 11, padrao: (d) => (d.length > 10 ? '(00) 00000-0000' : '(00) 0000-0000') },
};

/**
 * Mascara enquanto digita (CPF ou telefone). O controle guarda so os digitos; a tela mostra formatado.
 * <input matInput appMascara="telefone" formControlName="telefone" />
 */
@Directive({
  selector: 'input[appMascara]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MascaraInputDirective), multi: true }],
  host: { inputmode: 'numeric', autocomplete: 'off', '(input)': 'aoDigitar()', '(blur)': 'aoSair()' },
})
export class MascaraInputDirective implements ControlValueAccessor {
  readonly appMascara = input.required<TipoMascara>();

  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(v: string | null | undefined): void {
    const d = (v ?? '').replace(/\D/g, '');
    const cfg = PADROES[this.appMascara()];
    // valor antigo fora do padrao (ex.: telefone com digitos demais) aparece cru, para o usuario corrigir
    this.el.nativeElement.value = d.length > cfg.max ? d : aplicarPadrao(d, cfg.padrao(d));
  }

  registerOnChange(fn: (v: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.el.nativeElement.disabled = disabled;
  }

  protected aoDigitar(): void {
    const input = this.el.nativeElement;
    const cfg = PADROES[this.appMascara()];
    const d = input.value.replace(/\D/g, '').slice(0, cfg.max);
    input.value = aplicarPadrao(d, cfg.padrao(d));
    input.setSelectionRange(input.value.length, input.value.length);
    this.onChange(d);
  }

  protected aoSair(): void {
    this.onTouched();
  }
}
