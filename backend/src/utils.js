/** Fecha local de hoy en formato YYYY-MM-DD. */
export function hoyLocal() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** true si el texto es una fecha real con formato YYYY-MM-DD. */
export function esFechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const fecha = new Date(a, m - 1, d);
  return fecha.getFullYear() === a && fecha.getMonth() === m - 1 && fecha.getDate() === d;
}

export function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

/** Respuesta 422 estándar con el detalle de errores por campo. */
export function responderValidacion(res, errores) {
  return res.status(422).json({
    mensaje: Object.values(errores)[0] ?? 'Datos inválidos',
    errores,
  });
}

/** URL pública de un archivo subido, tomando el host con el que llegó la petición. */
export function urlArchivo(req, archivo) {
  return `${req.protocol}://${req.get('host')}/uploads/${archivo}`;
}
