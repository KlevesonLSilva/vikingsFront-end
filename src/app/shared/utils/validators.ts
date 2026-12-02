import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { cpfValido } from './format';

export const cpfValidator: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || cpfValido(c.value) ? null : { cpf: true };
