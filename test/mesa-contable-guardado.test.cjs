const assert = require('node:assert/strict');
const test = require('node:test');

const carga = import('../js/mesa-contable-guardado.js');
const ejercicio = import('../js/mesa-contable-calculo.js');

function asiento(operacion, id, concepto = operacion.concepto) {
  return { id, fecha: operacion.fecha, concepto, lineas: operacion.lineas };
}

async function pruebaAnterior() {
  const { ejercicios } = await ejercicio;
  const { firmaCasoContable } = await carga;
  const [tienda, estudio, taller] = ejercicios;
  const anterior = {
    activo: estudio.id,
    casos: {
      [tienda.id]: [asiento(tienda.operaciones[0], 'tienda-antigua')],
      [estudio.id]: [asiento(estudio.operaciones[0], 'estudio-antiguo')],
      [taller.id]: [asiento(taller.operaciones[0], 'taller-antiguo')],
    },
  };
  const locales = new Map(Object.entries(anterior.casos)
    .map(([id, asientos]) => [id, asientos.map(item => ({ ...item, id: item.id + '-al-recargar' }))]));
  const referencias = new Map([...locales].map(([id, asientos]) => [id, {
    guardada: firmaCasoContable(anterior.casos[id]),
    local: firmaCasoContable(asientos),
  }]));
  return { anterior, locales, referencias, tienda, estudio, taller };
}

test('guardar un caso conserva el nuevo asiento registrado en otro caso desde otra pestaña', async () => {
  const { conciliarPracticasContables } = await carga;
  const { anterior, locales, referencias, tienda, estudio, taller } = await pruebaAnterior();
  const remoto = {
    activo: taller.id,
    casos: {
      ...anterior.casos,
      [taller.id]: [...anterior.casos[taller.id], asiento(taller.operaciones[1], 'en-otra-pestaña')],
    },
  };
  const editados = [...locales.get(tienda.id), asiento(tienda.operaciones[1], 'en-esta-pestaña')];
  locales.set(tienda.id, editados);
  const resultado = conciliarPracticasContables(remoto, tienda.id, locales, referencias);
  assert.deepEqual(resultado.datos, {
    activo: tienda.id,
    casos: { ...remoto.casos, [tienda.id]: editados },
  });
  assert.deepEqual([...resultado.recibidos], [taller.id]);
  assert.deepEqual([...resultado.cambiados], [tienda.id]);
  assert.deepEqual(resultado.datos.casos[estudio.id], anterior.casos[estudio.id]);
});

test('rechaza cambios distintos sobre un mismo caso y no modifica el guardado existente', async () => {
  const { conciliarPracticasContables } = await carga;
  const { anterior, locales, referencias, tienda, estudio } = await pruebaAnterior();
  const remoto = {
    ...anterior,
    casos: {
      ...anterior.casos,
      [estudio.id]: [asiento(estudio.operaciones[0], 'en-otra-pestaña', 'Cambio remoto')],
    },
  };
  const copia = structuredClone(remoto);
  locales.set(estudio.id, [asiento(estudio.operaciones[0], 'en-esta-pestaña', 'Cambio local')]);
  assert.deepEqual(conciliarPracticasContables(remoto, tienda.id, locales, referencias), { conflicto: estudio.id });
  assert.deepEqual(remoto, copia);
});

test('volver a guardar sin editar no reemplaza identificadores ni el contenido de casos antiguos', async () => {
  const { conciliarPracticasContables } = await carga;
  const { anterior, locales, referencias, tienda } = await pruebaAnterior();
  const resultado = conciliarPracticasContables(anterior, tienda.id, locales, referencias);
  assert.deepEqual(resultado.datos.casos, anterior.casos);
  assert.equal(resultado.cambiados.size, 0);
});

test('una versión ilegible o un caso cargado parcialmente conserva su contenido', async () => {
  const { leerPracticasContables, conciliarPracticasContables, firmaCasoContable } = await carga;
  const almacen = { getItem: () => '{mal', setItem: () => assert.fail('No reemplazar un guardado dañado') };
  assert.throws(() => leerPracticasContables(almacen, 'prueba'), SyntaxError);
  const { anterior, locales, referencias, tienda } = await pruebaAnterior();
  anterior.casos[tienda.id].push({ concepto: 'Asiento ilegible' });
  referencias.get(tienda.id).guardada = firmaCasoContable(anterior.casos[tienda.id]);
  locales.set(tienda.id, [...locales.get(tienda.id), asiento(tienda.operaciones[1], 'nuevo-asiento')]);
  assert.deepEqual(conciliarPracticasContables(anterior, tienda.id, locales, referencias), { incompleto: tienda.id });
});
