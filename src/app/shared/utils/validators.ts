import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { cpfValido, telefoneValido } from './format';

export const cpfValidator: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || cpfValido(c.value) ? null : { cpf: true };

/** Opcional: vazio passa; preenchido precisa de DDD + 8 ou 9 digitos. */
export const telefoneValidator: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || telefoneValido(c.value) ? null : { telefone: true };
