import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import type { FotoEvidencia } from '../models/inspeccion.model';
import { hoyISO, soloFecha } from '../utils/fechas';

/** Validador de control: la fecha no puede ser posterior a hoy. */
export const fechaNoFuturaValidator: ValidatorFn = (
  control: AbstractControl<string | null>,
): ValidationErrors | null => {
  const fecha = soloFecha(control.value);
  if (!fecha) return null; // de "obligatorio" se encarga Validators.required
  return fecha > hoyISO() ? { fechaFutura: true } : null;
};

/**
 * Validador de grupo: si requiere seguimiento, la fecha de seguimiento
 * debe ser posterior a la fecha de inspección.
 */
export const seguimientoPosteriorValidator: ValidatorFn = (grupo: AbstractControl): ValidationErrors | null => {
  const requiere = grupo.get('requiereSeguimiento')?.value as boolean;
  const fecha = soloFecha(grupo.get('fecha')?.value as string | null);
  const seguimiento = soloFecha(grupo.get('fechaSeguimiento')?.value as string | null);
  if (!requiere || !fecha || !seguimiento) return null;
  return seguimiento > fecha ? null : { seguimientoNoPosterior: true };
};

/** Validador de control: cantidad de fotografías entre min y max. */
export function rangoFotosValidator(min: number, max: number): ValidatorFn {
  return (control: AbstractControl<FotoEvidencia[] | null>): ValidationErrors | null => {
    const cantidad = control.value?.length ?? 0;
    if (cantidad < min) return { minFotos: { requeridas: min, actuales: cantidad } };
    if (cantidad > max) return { maxFotos: { permitidas: max, actuales: cantidad } };
    return null;
  };
}
