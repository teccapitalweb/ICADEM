const DIA = 86400000;
const INICIO_2026 = Date.UTC(2026, 0, 1);
const FIN_2026 = Date.UTC(2026, 11, 31);
const UMBRAL_UMA = Date.UTC(2026, 1, 1);
const salariosMinimos = { general: 315.04, frontera: 440.87 };

export const causas = {
  renuncia: 'Renuncia voluntaria',
  justificado: 'Despido justificado',
  injustificado: 'Despido injustificado',
  aguinaldo: 'Solo aguinaldo',
};

function fechaUTC(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return NaN;
  const fecha = Date.parse(valor + 'T00:00:00Z');
  return Number.isFinite(fecha) && new Date(fecha).toISOString().slice(0, 10) === valor ? fecha : NaN;
}

function sumarFecha(timestamp, anios, meses = 0) {
  const fecha = new Date(timestamp);
  const primero = new Date(Date.UTC(fecha.getUTCFullYear() + anios, fecha.getUTCMonth() + meses, 1));
  const ultimo = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0)).getUTCDate();
  return Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth(), Math.min(ultimo, fecha.getUTCDate()));
}

export function diasVacaciones(anioServicio) {
  return anioServicio <= 5 ? 10 + 2 * anioServicio : 20 + 2 * Math.ceil((anioServicio - 5) / 5);
}

export function salarioIntegradoValido({ causa, salario, integrado }) {
  return causa !== 'injustificado' || integrado === 0 || integrado >= salario;
}

export function calcularBaja(datos) {
  const ingreso = fechaUTC(datos.ingreso);
  const corte = fechaUTC(datos.corte);
  if (!Number.isFinite(ingreso) || !Number.isFinite(corte) || corte < ingreso || corte < INICIO_2026 || corte > FIN_2026 ||
      !salarioIntegradoValido(datos)) return null;
  const fin = corte + DIA;
  // El corte es el último día laborado. Un ciclo completo termina en la víspera del aniversario.
  let anios = new Date(fin).getUTCFullYear() - new Date(ingreso).getUTCFullYear();
  if (sumarFecha(ingreso, anios) > fin) anios--;
  const aniversario = sumarFecha(ingreso, anios);
  const siguiente = sumarFecha(ingreso, anios + 1);
  const fraccion = (fin - aniversario) / (siguiente - aniversario);
  const antiguedad = anios + fraccion;
  const diasServicio = (fin - ingreso) / DIA;
  const diasCalendario = (fin - Math.max(ingreso, INICIO_2026)) / DIA;
  const diasAguinaldo = Math.max(0, diasCalendario - datos.diasSinAguinaldo);
  const vacacionesAnuales = Math.max(diasVacaciones(anios + 1), datos.vacacionesContrato);
  const vacacionesProporcionales = Math.max(0, vacacionesAnuales * fraccion - datos.vacacionesAnticipadas);
  const vacacionesTotal = vacacionesProporcionales + datos.vacacionesPendientes;
  const cuota = datos.salario;
  const integrado = datos.integrado || cuota * (1 + (datos.aguinaldoAnual + vacacionesAnuales * datos.primaVacacional / 100) / 365);
  const minimo = salariosMinimos[datos.zona];
  const baseAntiguedad = Math.min(Math.max(cuota, minimo), 2 * minimo);
  const uma = corte < UMBRAL_UMA ? 113.14 : 117.31;
  const aniosISR = anios + Number(fin > sumarFecha(aniversario, 0, 6));
  let exentoSeparacion = Math.round(90 * uma * aniosISR * 100);
  const filas = [];
  const dinero = importe => Math.round(Math.max(0, importe) * 100);
  function agregar(nombre, detalle, importe, exencion = 0, separacion = false) {
    const bruto = dinero(importe);
    const exento = Math.min(bruto, separacion ? exentoSeparacion : dinero(exencion));
    if (separacion) exentoSeparacion -= exento;
    filas.push({ nombre, detalle, bruto, exento, gravado: bruto - exento, separacion });
  }

  if (datos.causa !== 'aguinaldo') {
    agregar('Salario pendiente', 'Días capturados × cuota diaria', datos.diasPendientes * cuota);
    agregar('Vacaciones pendientes y proporcionales', 'Saldo previo + parte del ciclo actual', vacacionesTotal * cuota);
    agregar('Prima vacacional', 'Vacaciones pagadas × porcentaje de prima', vacacionesTotal * cuota * datos.primaVacacional / 100,
      15 * uma - datos.exentoPrimaUsado);
  }
  agregar('Aguinaldo proporcional', 'Días computables de 2026 ÷ 365 × días de aguinaldo × cuota diaria',
    datos.aguinaldoAnual * diasAguinaldo / 365 * cuota - datos.aguinaldoPagado, 30 * uma - datos.exentoAguinaldoUsado);

  if (['justificado', 'injustificado'].includes(datos.causa) || (datos.causa === 'renuncia' && anios >= 15)) {
    agregar('Prima de antigüedad', '12 días por año de servicio · base diaria topada', 12 * antiguedad * baseAntiguedad, 0, true);
  }
  if (datos.causa === 'injustificado') {
    agregar('Indemnización constitucional', '90 días × salario diario integrado', 90 * integrado, 0, true);
    if (datos.veinteDias) {
      agregar('Indemnización de 20 días por año', 'Supuesto confirmado · relación por tiempo indeterminado', 20 * antiguedad * integrado, 0, true);
    }
  }
  const totales = filas.reduce((total, fila) => ({
    bruto: total.bruto + fila.bruto, exento: total.exento + fila.exento, gravado: total.gravado + fila.gravado,
  }), { bruto: 0, exento: 0, gravado: 0 });
  return { filas, totales, anios, fraccion, diasServicio, diasAguinaldo, vacacionesAnuales, vacacionesProporcionales,
    integrado, baseAntiguedad, uma, aniosISR };
}
