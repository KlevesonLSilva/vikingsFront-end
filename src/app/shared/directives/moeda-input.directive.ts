import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Ate 99.999.999,99 (o backend aceita 10 digitos inteiros). */
const MAX_DIGITOS = 10;

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Mascara de dinheiro estilo maquininha: os digitos entram pelos centavos (1 → 0,01; 1500 → 15,00) e o
 * campo mostra 1.234,56. O controle recebe number (ou null quando vazio). Use com o prefixo "R$" do campo:
 * <mat-form-field floatLabel="always"> ... <span matTextPrefix>R$&nbsp;</span>
 * <input matInput appMoeda placeholder="0,00" formControlName="preco" />
 */
@Directive({
  selector: 'input[appMoeda]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoedaInputDirective), multi: true }],
  host: {
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'off',
    '(input)': 'aoDigitar($event)',
    '(blur)': 'aoSair()',
  },
})
export class MoedaInputDirective implements ControlValueAccessor {
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private onChange: (v: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(v: number | null | undefined): void {
    this.el.nativeElement.value = v === null || v === undefined || Number.isNaN(v) ? '' : FORMATO.format(v);
  }

  registerOnChange(fn: (v: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.el.nativeElement.disabled = disabled;
  }

  protected aoDigitar(ev: Event): void {
    const input = this.el.nativeElement;
    const digitos = input.value.replace(/\D/g, '');
    const apagando = (ev as InputEvent).inputType?.startsWith('delete') ?? false;
    const valor = Number(digitos.replace(/^0+/, '').slice(0, MAX_DIGITOS) || '0') / 100;
    // vazio (ou apagou ate zerar) = sem valor
    if (!digitos || (apagando && valor === 0)) {
      input.value = '';
      this.onChange(null);
      return;
    }
    input.value = FORMATO.format(valor);
    input.setSelectionRange(input.value.length, input.value.length);
    this.onChange(valor);
  }

  protected aoSair(): void {
    this.onTouched();
  }
}
