function esRegistro(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

export function leerPracticasContables(almacen, clave) {
  const valor = almacen.getItem(clave);
  if (valor === null) return { casos: {} };
  const datos = JSON.parse(valor);
  if (!esRegistro(datos) || !esRegistro(datos.casos)) {
    throw new TypeError('El guardado de prácticas es incompatible.');
  }
  return datos;
}

export function firmaCasoContable(asientos = []) {
  // El identificador de cada asiento puede cambiar al recargar. El contenido decide si hubo una edición.
  return JSON.stringify(Array.isArray(asientos)
    ? asientos.map(asiento => [asiento?.fecha, asiento?.concepto, asiento?.lineas])
    : asientos);
}

export function conciliarPracticasContables(actual, activo, expedientes, referencias) {
  const casos = { ...actual.casos };
  const cambiados = new Set();
  const recibidos = new Set();
  for (const [id, local] of expedientes) {
    const referencia = referencias.get(id);
    const firmaLocal = firmaCasoContable(local);
    const firmaActual = firmaCasoContable(casos[id]);
    if (firmaLocal === referencia.local) {
      if (firmaActual !== referencia.guardada) recibidos.add(id);
      continue;
    }
    if (firmaActual !== firmaLocal) {
      if (firmaActual !== referencia.guardada) return { conflicto: id };
      if (referencia.guardada !== referencia.local) return { incompleto: id };
      casos[id] = local;
    }
    cambiados.add(id);
  }
  return { datos: { ...actual, activo, casos }, cambiados, recibidos };
}
