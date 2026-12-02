/** Fecha local de hoy en formato YYYY-MM-DD. */
export function hoyISO(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** ion-datetime puede emitir "YYYY-MM-DDTHH:mm:ss"; nos quedamos solo con la fecha. */
export function soloFecha(valor: string | null | undefined): string {
  return (valor ?? '').substring(0, 10);
}
