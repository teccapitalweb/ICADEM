export const limites = Object.freeze({ asientos: 999, lineas: 24, centavos: 99_999_999_999, concepto: 160 });

export const catalogo = Object.freeze([
  { id: 'caja', codigo: '101', nombre: 'Caja', tipo: 'activo' },
  { id: 'bancos', codigo: '102', nombre: 'Bancos', tipo: 'activo' },
  { id: 'clientes', codigo: '103', nombre: 'Clientes', tipo: 'activo' },
  { id: 'inventarios', codigo: '104', nombre: 'Inventarios', tipo: 'activo' },
  { id: 'equipo', codigo: '110', nombre: 'Equipo', tipo: 'activo' },
  { id: 'proveedores', codigo: '201', nombre: 'Proveedores', tipo: 'pasivo' },
  { id: 'prestamos', codigo: '202', nombre: 'Préstamos por pagar', tipo: 'pasivo' },
  { id: 'capital', codigo: '301', nombre: 'Capital aportado', tipo: 'capital' },
  { id: 'ventas', codigo: '401', nombre: 'Ventas', tipo: 'ingreso' },
  { id: 'ingresos-servicios', codigo: '402', nombre: 'Ingresos por servicios', tipo: 'ingreso' },
  { id: 'costo-ventas', codigo: '501', nombre: 'Costo de ventas', tipo: 'gasto' },
  { id: 'renta', codigo: '502', nombre: 'Gasto de renta', tipo: 'gasto' },
  { id: 'servicios', codigo: '503', nombre: 'Gasto de servicios', tipo: 'gasto' },
  { id: 'sueldos', codigo: '504', nombre: 'Sueldos', tipo: 'gasto' },
  { id: 'insumos', codigo: '505', nombre: 'Insumos consumidos', tipo: 'gasto' },
  { id: 'intereses', codigo: '506', nombre: 'Intereses pagados', tipo: 'gasto' },
].map(Object.freeze));

const cuentas = new Set(catalogo.map(cuenta => cuenta.id));
const importeValido = importe => Number.isSafeInteger(importe) && importe >= 0 && importe <= limites.centavos;

function fechaValida(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const tiempo = Date.parse(fecha + 'T00:00:00Z');
  return Number.isFinite(tiempo) && new Date(tiempo).toISOString().slice(0, 10) === fecha;
}

export function validarAsiento(asiento, periodo) {
  const { fecha, concepto, lineas } = asiento ?? {};
  if (!Array.isArray(lineas) || lineas.length > limites.lineas) {
    return { valido: false, error: 'Usa de 2 a ' + limites.lineas + ' líneas por asiento.', cargos: 0, abonos: 0, diferencia: 0 };
  }

  let cargos = 0;
  let abonos = 0;
  let lineasValidas = true;
  const cuentasUsadas = new Set();
  for (const linea of lineas) {
    const { cuenta, cargo, abono } = linea ?? {};
    const cargoValido = importeValido(cargo);
    const abonoValido = importeValido(abono);
    if (cargoValido) cargos += cargo;
    if (abonoValido) abonos += abono;
    if (!cuentas.has(cuenta) || !cargoValido || !abonoValido || (cargo > 0) === (abono > 0)) {
      lineasValidas = false;
    } else {
      cuentasUsadas.add(cuenta);
    }
  }

  let error = '';
  if (!fechaValida(fecha)) error = 'Captura una fecha válida.';
  else if (periodo && fecha.slice(0, 7) !== periodo) error = 'La fecha debe corresponder al mes del ejercicio.';
  else if (typeof concepto !== 'string' || !concepto.trim() || concepto.length > limites.concepto) {
    error = 'Escribe un concepto de hasta ' + limites.concepto + ' caracteres.';
  } else if (lineas.length < 2) error = 'Registra por lo menos dos líneas.';
  else if (!lineasValidas) error = 'Elige una cuenta y captura un cargo o un abono por línea.';
  else if (cuentasUsadas.size < 2) error = 'Usa al menos dos cuentas diferentes.';
  else if (cargos !== abonos) error = 'La suma de cargos debe ser igual a la suma de abonos.';

  return { valido: !error, error, cargos, abonos, diferencia: cargos - abonos };
}

export function analizarAsientos(asientos) {
  if (!Array.isArray(asientos) || asientos.length > limites.asientos) {
    throw new TypeError('La práctica admite hasta ' + limites.asientos + ' asientos.');
  }
  for (const [i, asiento] of asientos.entries()) {
    const revision = validarAsiento(asiento);
    if (!revision.valido) throw new TypeError('Asiento ' + (i + 1) + '. ' + revision.error);
  }
  const diario = [...asientos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const porCuenta = new Map(catalogo.map(cuenta => [
    cuenta.id, { cuenta, movimientos: [], cargos: 0, abonos: 0, deudor: 0, acreedor: 0 },
  ]));
  for (const asiento of diario) {
    for (const { cuenta, cargo, abono } of asiento.lineas) {
      const fila = porCuenta.get(cuenta);
      fila.cargos += cargo;
      fila.abonos += abono;
      const saldo = fila.cargos - fila.abonos;
      fila.deudor = Math.max(0, saldo);
      fila.acreedor = Math.max(0, -saldo);
      fila.movimientos.push({ id: asiento.id, fecha: asiento.fecha, concepto: asiento.concepto, cargo, abono, saldo });
    }
  }
  const mayor = [...porCuenta.values()].filter(fila => fila.movimientos.length > 0);
  const balanza = mayor.map(({ cuenta, cargos, abonos, deudor, acreedor }) =>
    ({ cuenta, cargos, abonos, deudor, acreedor }));
  const totalesBalanza = balanza.reduce((total, fila) => ({
    cargos: total.cargos + fila.cargos,
    abonos: total.abonos + fila.abonos,
    deudor: total.deudor + fila.deudor,
    acreedor: total.acreedor + fila.acreedor,
  }), { cargos: 0, abonos: 0, deudor: 0, acreedor: 0 });

  const detalle = { activo: [], pasivo: [], capital: [], ingreso: [], gasto: [] };
  for (const fila of balanza) {
    const { cuenta, deudor, acreedor } = fila;
    const saldoNatural = ['activo', 'gasto'].includes(cuenta.tipo) ? deudor - acreedor : acreedor - deudor;
    detalle[cuenta.tipo].push({ cuenta, saldo: saldoNatural });
  }
  const sumar = tipo => detalle[tipo].reduce((suma, fila) => suma + fila.saldo, 0);
  const ingresos = sumar('ingreso');
  const gastos = sumar('gasto');
  const utilidad = ingresos - gastos;
  const activos = sumar('activo');
  const pasivos = sumar('pasivo');
  const capital = sumar('capital');
  return {
    diario, mayor, balanza, totalesBalanza,
    balance: { activos, pasivos, capital, resultado: utilidad, diferencia: activos - pasivos - capital - utilidad,
      detalle: { activos: detalle.activo, pasivos: detalle.pasivo, capital: detalle.capital } },
    resultados: { ingresos, gastos, utilidad, detalle: { ingresos: detalle.ingreso, gastos: detalle.gasto } },
  };
}

// Importes ficticios expresados en pesos para facilitar la lectura de los casos.
function operacion(fecha, concepto, consigna, lineas) {
  return { fecha, concepto, consigna, lineas: lineas.map(([cuenta, cargo, abono]) =>
    ({ cuenta, cargo: cargo * 100, abono: abono * 100 })) };
}

export const ejercicios = [
  {
    id: 'tienda-los-olivos',
    nombre: 'Tienda Los Olivos',
    descripcion: 'Practica ventas de contado y a crédito con inventario, costo de ventas y cobros parciales.',
    periodo: '2026-01',
    operaciones: [
      operacion('2026-01-02', 'Aportación inicial', 'La propietaria aporta $40,000 en efectivo para abrir la tienda.',
        [['caja', 40000, 0], ['capital', 0, 40000]]),
      operacion('2026-01-04', 'Compra de mercancía', 'Compra mercancía por $12,000. Paga $5,000 en efectivo y deja $7,000 pendientes con su proveedor.',
        [['inventarios', 12000, 0], ['caja', 0, 5000], ['proveedores', 0, 7000]]),
      operacion('2026-01-09', 'Venta de contado y salida de mercancía', 'Vende en efectivo por $9,000. La mercancía que salió tenía un costo de $4,500.',
        [['caja', 9000, 0], ['ventas', 0, 9000], ['costo-ventas', 4500, 0], ['inventarios', 0, 4500]]),
      operacion('2026-01-13', 'Pago de renta', 'Paga en efectivo $1,800 por la renta del local del mes.',
        [['renta', 1800, 0], ['caja', 0, 1800]]),
      operacion('2026-01-18', 'Venta a crédito y salida de mercancía', 'Vende a crédito por $2,500. La mercancía vendida tenía un costo de $1,100.',
        [['clientes', 2500, 0], ['ventas', 0, 2500], ['costo-ventas', 1100, 0], ['inventarios', 0, 1100]]),
      operacion('2026-01-24', 'Abono al proveedor', 'Paga $2,000 en efectivo al proveedor por la mercancía que compró a crédito.',
        [['proveedores', 2000, 0], ['caja', 0, 2000]]),
      operacion('2026-01-28', 'Cobro parcial al cliente', 'Recibe $1,500 en efectivo del cliente que compró a crédito.',
        [['caja', 1500, 0], ['clientes', 0, 1500]]),
    ],
  },
  {
    id: 'estudio-lumen',
    nombre: 'Estudio Lumen',
    descripcion: 'Distingue ingresos devengados, cobros y compras de equipo en un negocio de servicios.',
    periodo: '2026-03',
    operaciones: [
      operacion('2026-03-02', 'Aportación al banco', 'Los socios depositan $36,000 en la cuenta bancaria del estudio como capital.',
        [['bancos', 36000, 0], ['capital', 0, 36000]]),
      operacion('2026-03-05', 'Adquisición de equipo', 'Adquiere equipo por $10,500 y paga por transferencia.',
        [['equipo', 10500, 0], ['bancos', 0, 10500]]),
      operacion('2026-03-08', 'Servicio entregado a crédito', 'Entrega un proyecto de diseño por $8,500. El cliente pagará después.',
        [['clientes', 8500, 0], ['ingresos-servicios', 0, 8500]]),
      operacion('2026-03-12', 'Insumos consumidos', 'Paga por transferencia $1,250 por insumos utilizados en el mes.',
        [['insumos', 1250, 0], ['bancos', 0, 1250]]),
      operacion('2026-03-18', 'Abono de un cliente', 'Recibe una transferencia de $4,200 del cliente del proyecto a crédito.',
        [['bancos', 4200, 0], ['clientes', 0, 4200]]),
      operacion('2026-03-21', 'Pago de internet', 'Paga $640 por el servicio de internet del mes mediante transferencia.',
        [['servicios', 640, 0], ['bancos', 0, 640]]),
      operacion('2026-03-25', 'Servicio cobrado al entregar', 'Cobra $5,700 por transferencia por un proyecto terminado ese día.',
        [['bancos', 5700, 0], ['ingresos-servicios', 0, 5700]]),
      operacion('2026-03-28', 'Pago de sueldos', 'Paga $3,200 de sueldos del mes por transferencia.',
        [['sueldos', 3200, 0], ['bancos', 0, 3200]]),
    ],
  },
  {
    id: 'taller-norte',
    nombre: 'Taller Norte',
    descripcion: 'Separa el capital, el financiamiento y los gastos por intereses de un taller de reparación.',
    periodo: '2026-05',
    operaciones: [
      operacion('2026-05-02', 'Capital y préstamo inicial', 'Ingresa $32,000 al banco. El propietario aporta $20,000 y la institución financiera presta los $12,000 restantes.',
        [['bancos', 32000, 0], ['capital', 0, 20000], ['prestamos', 0, 12000]]),
      operacion('2026-05-04', 'Adquisición de equipo', 'Compra equipo de taller por $15,000 y lo paga por transferencia.',
        [['equipo', 15000, 0], ['bancos', 0, 15000]]),
      operacion('2026-05-06', 'Insumos consumidos a crédito', 'Adquiere y utiliza insumos por $4,800. El pago queda pendiente con el proveedor.',
        [['insumos', 4800, 0], ['proveedores', 0, 4800]]),
      operacion('2026-05-12', 'Servicio cobrado al entregar', 'Concluye una reparación y recibe $7,400 por transferencia.',
        [['bancos', 7400, 0], ['ingresos-servicios', 0, 7400]]),
      operacion('2026-05-16', 'Servicios prestados a crédito', 'Entrega reparaciones por $9,600 que el cliente pagará el próximo mes.',
        [['clientes', 9600, 0], ['ingresos-servicios', 0, 9600]]),
      operacion('2026-05-20', 'Abono al proveedor', 'Transfiere $2,400 para cubrir la mitad de la deuda con el proveedor.',
        [['proveedores', 2400, 0], ['bancos', 0, 2400]]),
      operacion('2026-05-23', 'Pago de préstamo e intereses', 'Transfiere $1,750 a la institución financiera. De esos, $1,500 cubren el principal y $250 son intereses.',
        [['prestamos', 1500, 0], ['intereses', 250, 0], ['bancos', 0, 1750]]),
      operacion('2026-05-29', 'Pago de sueldos', 'Paga los sueldos del mes, $5,200, por transferencia.',
        [['sueldos', 5200, 0], ['bancos', 0, 5200]]),
    ],
  },
];
