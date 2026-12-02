const test = require('node:test');
const assert = require('node:assert/strict');

const rh = import('../js/simulador-rh-calculo.js');
const contable = import('../js/mesa-contable-calculo.js');

const casoRH = {
  causa: 'injustificado', zona: 'general', ingreso: '2026-01-01', corte: '2026-01-01',
  salario: 500, integrado: 0, primaVacacional: 25, aguinaldoAnual: 15,
  diasPendientes: 0, diasSinAguinaldo: 0, vacacionesContrato: 0, vacacionesAnticipadas: 0,
  vacacionesPendientes: 0, aguinaldoPagado: 0, exentoPrimaUsado: 0, exentoAguinaldoUsado: 0, veinteDias: false,
};

test('RH rechaza un salario integrado inferior a la cuota diaria y permite estimarlo con cero', async () => {
  const { calcularBaja } = await rh;
  assert.equal(calcularBaja({ ...casoRH, integrado: 499.99 }), null);
  const estimado = calcularBaja(casoRH);
  assert.ok(estimado.integrado > casoRH.salario);
  const conSalarioCapturado = calcularBaja({ ...casoRH, integrado: 600 });
  assert.equal(conSalarioCapturado.filas.find(f => f.nombre === 'Indemnización constitucional').bruto, 5_400_000);
});

test('RH prorratea un solo día, excluye conceptos de baja y resta aguinaldo ya pagado', async () => {
  const { calcularBaja } = await rh;
  const datos = { ...casoRH, causa: 'aguinaldo', integrado: 1 };
  assert.equal(calcularBaja(datos).totales.bruto, 2055);
  const pagado = calcularBaja({ ...datos, aguinaldoPagado: 20.55 });
  assert.equal(pagado.filas.length, 1);
  assert.deepEqual(pagado.totales, { bruto: 0, exento: 0, gravado: 0 });
  assert.equal(calcularBaja({ ...casoRH, ingreso: '2026-01-02' }), null);
});

test('Contable cuadra los asientos y la ecuación de las tres empresas de práctica', async () => {
  const { analizarAsientos, ejercicios, validarAsiento } = await contable;
  const utilidades = new Map([['Tienda Los Olivos', 410_000], ['Estudio Lumen', 911_000], ['Taller Norte', 675_000]]);
  assert.equal(ejercicios.length, utilidades.size);
  for (const caso of ejercicios) {
    for (const asiento of caso.operaciones) assert.ok(validarAsiento(asiento, caso.periodo).valido);
    const estado = analizarAsientos(caso.operaciones);
    const { cargos, abonos, deudor, acreedor } = estado.totalesBalanza;
    assert.equal(cargos, abonos);
    assert.equal(deudor, acreedor);
    assert.equal(estado.balance.diferencia, 0);
    assert.equal(estado.resultados.utilidad, utilidades.get(caso.nombre));
  }
});

test('Contable detecta un descuadre de un centavo y una fecha fuera del ejercicio', async () => {
  const { validarAsiento } = await contable;
  const asiento = { fecha: '2026-11-15', concepto: 'Venta de contado',
    lineas: [{ cuenta: 'caja', cargo: 12999, abono: 0 }, { cuenta: 'ventas', cargo: 0, abono: 13000 }] };
  const descuadrado = validarAsiento(asiento, '2026-11');
  assert.equal(descuadrado.valido, false);
  assert.equal(descuadrado.diferencia, -1);
  const conFechaIncorrecta = validarAsiento(asiento, '2026-12');
  assert.equal(conFechaIncorrecta.valido, false);
  assert.match(conFechaIncorrecta.error, /mes del ejercicio/);
});
