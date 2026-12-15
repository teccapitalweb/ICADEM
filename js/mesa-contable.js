import { catalogo, ejercicios, limites, validarAsiento, analizarAsientos } from './mesa-contable-calculo.js?v=1';
import { conciliarPracticasContables, firmaCasoContable, leerPracticasContables } from './mesa-contable-guardado.js?v=1';
import { conGuardadoLocal } from './guardado-local.js?v=1';

const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' });
const formatoPeriodo = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const mxn = importe => moneda.format(importe / 100);
const fecha = iso => formatoFecha.format(new Date(iso + 'T00:00:00Z'));
const claveDemo = 'icadem:mesa-contable:demo:v2';
const tabs = { diario: 'Libro diario', mayor: 'Cuentas T', balanza: 'Balanza', balance: 'Balance general', resultados: 'Estado de resultados' };
const cuentas = new Map(catalogo.map(cuenta => [cuenta.id, cuenta]));
const tipos = { activo: 'Activo', pasivo: 'Pasivo', capital: 'Capital', ingreso: 'Ingreso', gasto: 'Gasto' };
const casoVenta = ejercicios.find(caso => caso.id === 'tienda-los-olivos');
const asientosMuestra = casoVenta.operaciones.slice(0, 3);
const muestra = analizarAsientos(asientosMuestra).resultados;

function leer(clave) {
  try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; }
}

function escribir(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; }
}

function nodo(tag, texto, clase) {
  const el = document.createElement(tag);
  if (texto != null) el.textContent = texto;
  if (clase) el.className = clase;
  return el;
}

function boton(texto, atributo, valor = '') {
  const el = nodo('button', texto);
  el.type = 'button';
  el.dataset[atributo] = valor;
  return el;
}

function tabla(titulo, columnas, filas) {
  const contenido = nodo('div', null, 'mc-table-wrap');
  const table = nodo('table', null, 'mc-table');
  contenido.tabIndex = 0;
  contenido.setAttribute('role', 'region');
  contenido.setAttribute('aria-label', titulo);
  const head = table.createTHead().insertRow();
  for (const texto of columnas) {
    const th = nodo('th', texto);
    th.scope = 'col';
    head.append(th);
  }
  const cuerpo = table.createTBody();
  for (const valores of filas) {
    const fila = cuerpo.insertRow();
    if (valores[0] === 'Total') fila.className = 'mc-total-row';
    for (const [columna, valor] of valores.entries()) {
      const celda = nodo('td', valor);
      if (columna > 0 && /^[-$0-9]/.test(String(valor))) celda.className = 'mc-amount';
      fila.append(celda);
    }
  }
  contenido.append(table);
  return contenido;
}

function reporteDiario(estado, imprimible) {
  const contenedor = nodo('div', null, 'mc-journal');
  for (const asiento of estado.diario) {
    const ficha = nodo('article', null, 'mc-journal-entry');
    const cab = nodo('header', null, 'mc-panel-head');
    const titulo = nodo('div');
    titulo.append(nodo('small', fecha(asiento.fecha)), nodo('h4', asiento.concepto));
    cab.append(titulo);
    if (!imprimible) cab.append(boton('Editar asiento', 'mcEditar', asiento.id));
    const filas = asiento.lineas.map(l => [cuentas.get(l.cuenta).nombre, mxn(l.cargo), mxn(l.abono)]);
    ficha.append(cab, tabla('Movimientos del asiento', ['Cuenta', 'Cargo', 'Abono'], filas));
    contenedor.append(ficha);
  }
  return contenedor;
}

function reporteMayor(estado) {
  const contenedor = nodo('div', null, 'mc-t-accounts');
  for (const fila of estado.mayor) {
    const ficha = nodo('article', null, 'mc-t-account');
    const n = Math.max(...['cargo', 'abono'].map(col => fila.movimientos.filter(m => m[col]).length));
    const lados = ['cargo', 'abono'].map(col => fila.movimientos.filter(m => m[col]).map(m => mxn(m[col]) + ' · ' + fecha(m.fecha)));
    const pares = Array.from({ length: n }, (_, i) => [lados[0][i] || '—', lados[1][i] || '—']);
    pares.push([mxn(fila.cargos), mxn(fila.abonos)]);
    const saldo = fila.deudor ? 'Saldo deudor ' + mxn(fila.deudor) : fila.acreedor ? 'Saldo acreedor ' + mxn(fila.acreedor) : 'Cuenta saldada';
    ficha.append(nodo('h4', fila.cuenta.nombre), nodo('small', saldo),
      tabla('Cuenta T de ' + fila.cuenta.nombre, ['Debe · cargos', 'Haber · abonos'], pares));
    contenedor.append(ficha);
  }
  return contenedor;
}

function reporteBalanza(estado, imprimible) {
  const filas = estado.balanza.map(f => [f.cuenta.nombre, ...['cargos', 'abonos', 'deudor', 'acreedor'].map(c => mxn(f[c]))]);
  const columnas = ['Cargos', 'Abonos', 'Saldo deudor', 'Saldo acreedor'];
  const claves = ['cargos', 'abonos', 'deudor', 'acreedor'];
  const suma = claves.map(c => mxn(estado.totalesBalanza[c]));
  const tablaBalanza = tabla('Balanza de comprobación', ['Cuenta', ...columnas], [...filas, ['Total', ...suma]]);
  if (imprimible) return tablaBalanza;

  const contenedor = nodo('div', null, 'mc-balance-responsive');
  const tarjetas = nodo('div', null, 'mc-balance-mobile');
  const detalle = movimientos => claves.map((clave, i) => [columnas[i], movimientos[clave]]);
  for (const item of estado.balanza) tarjetas.append(fichaEstado(item.cuenta.nombre, detalle(item)));
  tarjetas.append(fichaEstado('Totales de la balanza', detalle(estado.totalesBalanza)));
  contenedor.append(tablaBalanza, tarjetas);
  return contenedor;
}

function fichaEstado(titulo, filas) {
  const ficha = nodo('article', null, 'mc-statement');
  const lista = nodo('dl');
  for (const [concepto, importe] of filas) lista.append(nodo('dt', concepto), nodo('dd', mxn(importe), 'mc-amount'));
  ficha.append(nodo('h4', titulo), lista);
  return ficha;
}

function reporteEstado(estado, tipo) {
  const contenedor = nodo('div', null, 'mc-statements');
  const porTipo = (grupo, acreedor = false) => estado.balanza.filter(f => f.cuenta.tipo === grupo && (f.deudor || f.acreedor)).map(f =>
    [f.cuenta.nombre, acreedor ? f.acreedor - f.deudor : f.deudor - f.acreedor]);
  if (tipo === 'balance') {
    const b = estado.balance;
    contenedor.append(fichaEstado('Activo', [...porTipo('activo'), ['Total del activo', b.activos]]),
      fichaEstado('Pasivo y capital', [...porTipo('pasivo', true), ['Total del pasivo', b.pasivos], ...porTipo('capital', true),
        ['Resultado del periodo', b.resultado], ['Total capital contable', b.capital + b.resultado],
        ['Total pasivo y capital', b.pasivos + b.capital + b.resultado]]));
  } else {
    const r = estado.resultados;
    contenedor.append(fichaEstado('Ingresos', [...porTipo('ingreso', true), ['Total de ingresos', r.ingresos]]),
      fichaEstado('Costos y gastos', [...porTipo('gasto'), ['Total de costos y gastos', r.gastos]]),
      fichaEstado('Resultado del periodo', [[r.utilidad < 0 ? 'Pérdida neta' : 'Utilidad neta', r.utilidad]]));
  }
  return contenedor;
}

function reporte(estado, tipo, imprimible = false) {
  if (!estado.diario.length) return nodo('p', 'Registra un asiento para ver el resultado de esta vista.', 'mc-empty');
  if (tipo === 'diario') return reporteDiario(estado, imprimible);
  if (tipo === 'mayor') return reporteMayor(estado);
  if (tipo === 'balanza') return reporteBalanza(estado, imprimible);
  return reporteEstado(estado, tipo);
}

function normalizarRegistro(caso, datos) {
  const asientos = Array.isArray(datos) ? datos.slice(0, limites.asientos).filter(a => validarAsiento(a, caso.periodo).valido) : [];
  return asientos.map(({ fecha, concepto, lineas }) => ({ id: crypto.randomUUID(), fecha, concepto, lineas }));
}

function limiteFecha(periodo) {
  const [anio, mes] = periodo.split('-').map(Number);
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
}

export function montarMesaContable(contenedor, { demo = false, cuenta } = {}) {
  const clave = !demo && cuenta ? 'icadem:mesa-contable:casos:v1:' + cuenta : null;
  let previo;
  try { if (clave) previo = leerPracticasContables(localStorage, clave); } catch {}
  const expedientes = new Map(ejercicios.map(e => [e.id, normalizarRegistro(e, previo?.casos?.[e.id])]));
  const referencias = new Map();
  const recordarCaso = (id, guardado, local) => referencias.set(id, {
    guardada: firmaCasoContable(guardado), local: firmaCasoContable(local),
  });
  for (const [id, local] of expedientes) recordarCaso(id, previo?.casos?.[id], local);
  const raiz = nodo('div', null, 'mt mc-ledger');
  raiz.innerHTML = `
    <header class="mt-cabecera">
      <div><p class="mt-marca">ICADEM · Auxiliar Contable</p><h2>Mesa Contable Interactiva</h2>
        <p>Registra ventas, compras y gastos, y consulta su efecto en tus reportes.</p></div>
      <span class="mt-reloj" hidden></span>
    </header>
    <section class="mt-expirada" hidden>
      <h3 tabindex="-1">Tu prueba terminó</h3>
      <p class="mt-expirada-resultado" data-mc-resultado-final hidden></p>
      <p>En el aula puedes seguir practicando, guardar tus asientos e imprimir tus reportes.</p>
      <div class="mt-acciones">
        <a class="mt-primario" href="#inscripcion" data-mc-destino="inscripcion">Ver inscripción al curso</a>
        <button type="button" data-mc-destino="herramienta">Volver al curso</button>
      </div>
    </section>
    <div class="mt-contenido">
      <section class="mc-guia" data-mc-guia hidden aria-label="Ejemplo guiado de venta">
        <div><h3>¿Cuánto queda de una venta de ${mxn(muestra.ingresos)}?</h3>
          <p>La mercancía costó ${mxn(muestra.gastos)}. Carga la aportación inicial, la compra y la venta ficticias, y comprueba qué utilidad muestran los reportes.</p></div>
        <button type="button" class="mt-primario" data-mc-ejemplo-venta>Cargar ejemplo y ver el resultado</button>
      </section>
      <div class="mt-resumen" aria-label="Resumen del periodo">
        <div class="mt-kpi mt-destacado"><span>Resultado del periodo</span><strong data-mc-utilidad></strong><small>Ingresos menos costos y gastos</small></div>
        <div class="mt-kpi"><span>Asientos registrados</span><strong data-mc-asientos></strong><small data-mc-periodo></small></div>
        <div class="mt-kpi"><span>Ecuación contable</span><strong data-mc-ecuacion></strong><small>Activo = Pasivo + Capital</small></div>
      </div>
      <div class="mc-workspace">
        <form class="mt-panel mc-entry" aria-label="Captura de asiento">
          <div class="mc-panel-head"><div><p class="mt-marca">Partida doble</p><h3 tabindex="-1" data-mc-titulo-asiento>Nuevo asiento</h3></div><span class="mc-status" data-state="neutral" data-mc-estado>Pendiente</span></div>
          <div><button type="button" data-mc-cargar-ejemplo>Cargar un asiento de ejemplo</button></div>
          <div class="mt-campos">
            <label>Fecha del asiento<input type="date" name="fecha" required></label>
            <label>Concepto<input type="text" name="concepto" maxlength="${limites.concepto}" placeholder="Ej. Venta al contado" required></label>
          </div>
          <div class="mc-postings"></div>
          <div class="mc-draft-totals"><span>Cargos <strong data-mc-cargos></strong></span><span>Abonos <strong data-mc-abonos></strong></span><span>Diferencia <strong data-mc-diferencia></strong></span></div>
          <p class="mt-nota" role="status" data-mc-validacion></p>
          <div class="mt-acciones">
            <button type="submit" class="mt-primario" data-mc-registrar>Registrar asiento</button>
            <button type="button" data-mc-agregar-linea>+ Añadir línea</button>
            <button type="button" data-mc-nuevo hidden>Cancelar edición</button>
            <button type="button" data-mc-quitar-asiento hidden>Quitar del diario</button>
          </div>
          <div class="mc-registro-aviso">
            <p role="status" tabindex="-1" data-mc-registro-mensaje></p>
            <div class="mt-acciones" data-mc-atajos hidden>
              <button type="button" data-mc-ir-reporte="diario">Ver diario</button>
              <button type="button" data-mc-ir-reporte="resultados">Ver resultado</button>
            </div>
          </div>
        </form>
        <aside class="mt-panel mc-challenge" aria-label="Caso de práctica">
          <div class="mc-panel-head"><div><p class="mt-marca">Caso de práctica</p><h3>Elige una empresa</h3></div></div>
          <label>Empresa del ejercicio<select data-mc-caso></select></label>
          <p class="mt-nota mc-case-meta" data-mc-caso-descripcion></p>
          <details><summary>Operaciones sugeridas</summary><ol class="mc-operations"></ol></details>
        </aside>
      </div>
      <section class="mt-panel mc-reports" aria-label="Reportes contables">
        <div class="mc-panel-head">
          <h3 tabindex="-1" data-mc-reporte-titulo>Reportes contables</h3>
          <button type="button" data-mc-editar-muestra hidden>Editar la venta</button>
        </div>
        <label class="mc-report-select">Elegir reporte<select data-mc-reporte></select></label>
        <div class="mc-tabs" role="group" aria-label="Seleccionar reporte"></div>
        <div class="mc-report-content"></div>
      </section>
      <footer class="mt-acciones mt-pie">
        <button type="button" class="mt-primario" data-mc-guardar${demo ? ' hidden' : ''}>Guardar prácticas</button>
        <button type="button" data-mc-imprimir${demo ? ' hidden' : ''}>Imprimir o guardar PDF</button>
        ${demo ? '<a class="mt-primario" href="#inscripcion" data-mc-destino="inscripcion">Ver inscripción al curso</a>' : ''}
        <button type="button" data-mc-deshacer hidden>Deshacer eliminación</button>
        <span role="status" data-mc-mensaje></span>
      </footer>
    </div>`;
  contenedor.replaceChildren(raiz);
  const $ = selector => raiz.querySelector(selector);
  const texto = (selector, valor) => { $(selector).textContent = valor; };
  const control = new AbortController();
  const escucha = (el, evento, fn) => el.addEventListener(evento, fn, { signal: control.signal });
  const form = $('.mc-entry');
  const lineas = $('.mc-postings');
  const selector = $('[data-mc-caso]');
  const selectorReporte = $('[data-mc-reporte]');
  const tituloReporte = $('[data-mc-reporte-titulo]');
  const avisoRegistro = $('[data-mc-registro-mensaje]');
  const imprimir = $('[data-mc-imprimir]');
  const guardar = $('[data-mc-guardar]');
  let caso = ejercicios.find(e => e.id === previo?.activo) || ejercicios[0];
  let registro = expedientes.get(caso.id);
  let borrador;
  let borradorInicial;
  let estado;
  let editando = null;
  let eliminado = null;
  let idMuestra = null;
  let tab = 'diario';
  const mensajeAula = 'Guardar e imprimir están disponibles en el aula.';
  const periodo = () => formatoPeriodo.format(new Date(caso.periodo + '-01T00:00:00Z'));
  const estadoMsg = mensaje => texto('[data-mc-mensaje]', mensaje);
  const descartarBorrador = () => JSON.stringify(borrador) === borradorInicial ||
    window.confirm('Tienes cambios sin registrar en este asiento. ¿Quieres sustituir el borrador?');
  for (const e of ejercicios) selector.append(new Option(e.nombre, e.id));
  for (const [claveTab, nombre] of Object.entries(tabs)) {
    $('.mc-tabs').append(boton(nombre, 'mcTab', claveTab));
    selectorReporte.append(new Option(nombre, claveTab));
  }
  guardar.disabled = !clave;

  function agregaLinea(datos = {}) {
    const fila = nodo('div', null, 'mc-posting');
    const cuenta = nodo('select');
    cuenta.name = 'cuenta';
    cuenta.append(new Option('Selecciona una cuenta', ''));
    for (const [tipo, nombre] of Object.entries(tipos)) {
      const grupo = nodo('optgroup');
      grupo.label = nombre;
      for (const item of catalogo.filter(c => c.tipo === tipo)) grupo.append(new Option(item.nombre, item.id));
      cuenta.append(grupo);
    }
    cuenta.value = datos.cuenta || '';
    const etiqueta = nodo('label', 'Cuenta');
    etiqueta.append(cuenta);
    fila.append(etiqueta);
    for (const [nombre, titulo] of [['cargo', 'Cargo'], ['abono', 'Abono']]) {
      const etiqueta = nodo('label', titulo);
      const entrada = nodo('input');
      entrada.type = 'number';
      entrada.name = nombre;
      entrada.inputMode = 'decimal';
      entrada.min = '0';
      entrada.max = String(limites.centavos / 100);
      entrada.step = '.01';
      entrada.placeholder = '0.00';
      if (datos[nombre]) entrada.value = String(datos[nombre] / 100);
      etiqueta.append(entrada);
      fila.append(etiqueta);
    }
    const quitar = boton('×', 'mcQuitarLinea');
    quitar.setAttribute('aria-label', 'Quitar línea');
    fila.append(quitar);
    lineas.append(fila);
    return cuenta;
  }

  function actualizarBorrador() {
    const monto = entrada => entrada.validity.valid ? Math.round((entrada.valueAsNumber || 0) * 100) : NaN;
    const partidas = [...lineas.children].map(f => ({
      cuenta: f.querySelector('select').value, cargo: monto(f.querySelector('[name="cargo"]')), abono: monto(f.querySelector('[name="abono"]')),
    }));
    borrador = { fecha: form.elements.fecha.value, concepto: form.elements.concepto.value.trim(), lineas: partidas };
    const resultado = validarAsiento(borrador, caso.periodo);
    const estadoBorrador = $('[data-mc-estado]');
    const completo = resultado.valido && (editando || registro.length < limites.asientos);
    estadoBorrador.dataset.state = resultado.valido ? 'balanced' : partidas.some(l => l.cargo || l.abono) ? 'unbalanced' : 'neutral';
    estadoBorrador.textContent = resultado.valido ? 'Cuadrado' : 'Pendiente';
    for (const tipo of ['cargos', 'abonos', 'diferencia']) texto('[data-mc-' + tipo + ']', mxn(Math.abs(resultado[tipo])));
    texto('[data-mc-validacion]', completo ? 'Cargos y abonos coinciden.' :
      registro.length >= limites.asientos && !editando ? 'El diario alcanzó su máximo de asientos.' : resultado.error || '');
    $('[data-mc-registrar]').disabled = !completo;
    $('[data-mc-agregar-linea]').disabled = partidas.length >= limites.lineas;
    for (const b of lineas.querySelectorAll('button')) b.disabled = partidas.length <= 2;
  }

  function cargarBorrador(asiento, id = null) {
    editando = id;
    form.elements.fecha.value = asiento?.fecha || caso.periodo + '-01';
    form.elements.concepto.value = asiento?.concepto || '';
    lineas.replaceChildren();
    for (const linea of asiento?.lineas || [{}, {}]) agregaLinea(linea);
    texto('[data-mc-titulo-asiento]', id ? 'Editar asiento' : 'Nuevo asiento');
    texto('[data-mc-registrar]', id ? 'Actualizar asiento' : 'Registrar asiento');
    $('[data-mc-nuevo]').hidden = $('[data-mc-quitar-asiento]').hidden = !id;
    avisoRegistro.textContent = '';
    actualizarBorrador();
    borradorInicial = JSON.stringify(borrador);
  }

  function mostrarReportes() {
    for (const b of $('.mc-tabs').children) b.setAttribute('aria-pressed', String(b.dataset.mcTab === tab));
    selectorReporte.value = tab;
    tituloReporte.textContent = tabs[tab];
    $('.mc-report-content').replaceChildren(reporte(estado, tab));
  }

  function irAlReporte(tipo) {
    tab = tipo;
    mostrarReportes();
    tituloReporte.focus({ preventScroll: true });
    tituloReporte.scrollIntoView({ block: 'start' });
  }

  function editarAsiento(id) {
    const asiento = registro.find(a => a.id === id);
    if (!asiento || !descartarBorrador()) return;
    cargarBorrador(asiento, asiento.id);
    const tituloAsiento = $('[data-mc-titulo-asiento]');
    tituloAsiento.focus({ preventScroll: true });
    tituloAsiento.scrollIntoView({ block: 'start' });
  }

  function actualizarRegistro() {
    estado = analizarAsientos(registro);
    texto('[data-mc-asientos]', String(registro.length));
    texto('[data-mc-utilidad]', registro.length ? mxn(estado.resultados.utilidad) : '—');
    texto('[data-mc-ecuacion]', registro.length ? (estado.balance.diferencia === 0 ? 'Cuadra' : 'Revisar') : '—');
    imprimir.disabled = !clave || !registro.length;
    $('[data-mc-guia]').hidden = caso !== casoVenta || registro.length > 0;
    $('[data-mc-atajos]').hidden = !registro.length;
    $('[data-mc-editar-muestra]').hidden = !idMuestra || !registro.some(a => a.id === idMuestra);
    $('[data-mc-deshacer]').hidden = !eliminado || eliminado.caso !== caso.id || registro.length >= limites.asientos;
    mostrarReportes();
  }

  function abrirCaso() {
    registro = expedientes.get(caso.id);
    selector.value = caso.id;
    texto('[data-mc-periodo]', periodo());
    texto('[data-mc-caso-descripcion]', caso.descripcion + ' Ejercicio en MXN, sin IVA.');
    form.elements.fecha.min = caso.periodo + '-01';
    form.elements.fecha.max = limiteFecha(caso.periodo);
    const items = caso.operaciones.map((operacion, indice) => {
      const li = nodo('li');
      const detalle = nodo('details');
      detalle.append(nodo('summary', 'Ver partida sugerida'),
        nodo('p', operacion.lineas.map(l => cuentas.get(l.cuenta).nombre + ' · ' + (l.cargo ? 'cargo ' + mxn(l.cargo) : 'abono ' + mxn(l.abono))).join(' / '), 'mt-nota'));
      li.append(nodo('small', fecha(operacion.fecha)), nodo('strong', operacion.consigna || operacion.concepto),
        boton('Usar fecha y concepto', 'mcOperacion', String(indice)), detalle);
      return li;
    });
    $('.mc-operations').replaceChildren(...items);
    cargarBorrador();
    actualizarRegistro();
  }

  escucha(selector, 'change', () => {
    if (!descartarBorrador()) {
      selector.value = caso.id;
      return;
    }
    caso = ejercicios.find(e => e.id === selector.value);
    tab = 'diario';
    abrirCaso();
    estadoMsg('Empresa de práctica cambiada.' + (demo ? ' ' + mensajeAula : ''));
  });
  escucha($('[data-mc-ejemplo-venta]'), 'click', () => {
    if (caso !== casoVenta || registro.length || !descartarBorrador()) return;
    const asientos = asientosMuestra.map(({ fecha, concepto, lineas }) => ({
      id: crypto.randomUUID(), fecha, concepto, lineas,
    }));
    idMuestra = asientos.at(-1).id;
    registro.push(...asientos);
    cargarBorrador();
    actualizarRegistro();
    avisoRegistro.textContent = 'Ejemplo ficticio cargado. Puedes editar la venta desde el diario.';
    irAlReporte('resultados');
  });
  escucha($('[data-mc-cargar-ejemplo]'), 'click', () => {
    if (!descartarBorrador()) return;
    cargarBorrador(caso.operaciones[0]);
    avisoRegistro.textContent = 'Ejemplo cargado. Revisa sus líneas y registra el asiento.';
  });
  escucha(form, 'input', actualizarBorrador);
  escucha(form, 'submit', evento => {
    evento.preventDefault();
    if (!validarAsiento(borrador, caso.periodo).valido || (!editando && registro.length >= limites.asientos)) return;
    const id = editando || crypto.randomUUID();
    const indice = registro.findIndex(asiento => asiento.id === id);
    const asiento = { ...borrador, id };
    registro.splice(indice < 0 ? registro.length : indice, indice < 0 ? 0 : 1, asiento);
    cargarBorrador();
    actualizarRegistro();
    avisoRegistro.textContent = indice < 0 ? 'Asiento registrado. Los reportes se actualizaron.' : 'Asiento actualizado.';
    avisoRegistro.focus({ preventScroll: true });
  });
  escucha($('[data-mc-agregar-linea]'), 'click', () => {
    agregaLinea().focus();
    actualizarBorrador();
  });
  escucha(lineas, 'click', evento => {
    const b = evento.target.closest('[data-mc-quitar-linea]');
    if (!b || lineas.children.length <= 2) return;
    const fila = b.closest('.mc-posting');
    const continua = fila.nextElementSibling || fila.previousElementSibling;
    fila.remove();
    actualizarBorrador();
    continua.querySelector('select').focus();
  });
  escucha($('[data-mc-nuevo]'), 'click', () => {
    if (!descartarBorrador()) return;
    cargarBorrador();
    form.elements.concepto.focus();
  });
  escucha($('[data-mc-quitar-asiento]'), 'click', () => {
    const indice = registro.findIndex(asiento => asiento.id === editando);
    if (indice < 0) return;
    eliminado = { caso: caso.id, asiento: registro.splice(indice, 1)[0], indice };
    cargarBorrador();
    actualizarRegistro();
    estadoMsg('Asiento quitado del diario.');
    $('[data-mc-deshacer]').focus();
  });
  escucha($('[data-mc-deshacer]'), 'click', () => {
    if (!eliminado || eliminado.caso !== caso.id || registro.length >= limites.asientos) return;
    registro.splice(eliminado.indice, 0, eliminado.asiento);
    eliminado = null;
    actualizarRegistro();
    actualizarBorrador();
    estadoMsg('Asiento recuperado.');
  });
  escucha($('.mc-operations'), 'click', evento => {
    const b = evento.target.closest('[data-mc-operacion]');
    if (!b || !descartarBorrador()) return;
    const op = caso.operaciones[Number(b.dataset.mcOperacion)];
    cargarBorrador({ fecha: op.fecha, concepto: op.concepto });
    form.querySelector('[name="cuenta"]').focus();
  });
  escucha($('[data-mc-atajos]'), 'click', evento => {
    const b = evento.target.closest('[data-mc-ir-reporte]');
    if (b) irAlReporte(b.dataset.mcIrReporte);
  });
  escucha(selectorReporte, 'change', () => {
    tab = selectorReporte.value;
    mostrarReportes();
  });
  escucha($('.mc-tabs'), 'click', evento => {
    const b = evento.target.closest('[data-mc-tab]');
    if (!b) return;
    tab = b.dataset.mcTab;
    mostrarReportes();
  });
  escucha($('.mc-report-content'), 'click', evento => {
    const b = evento.target.closest('[data-mc-editar]');
    if (b) editarAsiento(b.dataset.mcEditar);
  });
  escucha($('[data-mc-editar-muestra]'), 'click', () => editarAsiento(idMuestra));
  function guardarExpedientes() {
    if (control.signal.aborted) return;
    const actual = leerPracticasContables(localStorage, clave);
    const { datos, cambiados, recibidos, conflicto, incompleto } =
      conciliarPracticasContables(actual, caso.id, expedientes, referencias);
    if (conflicto) {
      const nombre = ejercicios.find(e => e.id === conflicto).nombre;
      estadoMsg('Otra pestaña guardó cambios en «' + nombre + '». Tus cambios siguen abiertos aquí.');
      return;
    }
    if (incompleto) {
      const nombre = ejercicios.find(e => e.id === incompleto).nombre;
      estadoMsg('No se pudieron abrir todos los asientos de «' + nombre + '». Se conservaron sus datos.');
      return;
    }
    localStorage.setItem(clave, JSON.stringify(datos));
    for (const id of cambiados) recordarCaso(id, datos.casos[id], expedientes.get(id));
    let pendiente = false;
    for (const id of recibidos) {
      if (id === caso.id && (editando || JSON.stringify(borrador) !== borradorInicial)) {
        pendiente = true;
        continue;
      }
      const expediente = normalizarRegistro(ejercicios.find(e => e.id === id), datos.casos[id]);
      expedientes.set(id, expediente);
      recordarCaso(id, datos.casos[id], expediente);
      if (id === caso.id) {
        registro = expediente;
        actualizarRegistro();
      }
    }
    estadoMsg('Prácticas guardadas en este navegador.' +
      (pendiente ? ' Después de terminar el asiento abierto, recarga para ver los cambios de la otra pestaña.' : ''));
  }
  escucha(guardar, 'click', async () => {
    if (!clave || guardar.disabled) return;
    guardar.disabled = true;
    try {
      await conGuardadoLocal(clave, guardarExpedientes);
    } catch {
      if (!control.signal.aborted) {
        estadoMsg('No se pudo guardar. Los datos que ya estaban en el navegador se conservaron.');
      }
    } finally {
      guardar.disabled = false;
    }
  });
  escucha(imprimir, 'click', () => {
    document.querySelector('.mc-print')?.remove();
    const hoja = nodo('article', null, 'mt-impresion mc-print');
    hoja.append(nodo('h1', 'Mesa Contable Interactiva'), nodo('p', caso.nombre + ' · ' + periodo()),
      nodo('p', 'Material de práctica de ICADEM · Importes en MXN'));
    for (const [tipo, titulo] of Object.entries(tabs)) {
      hoja.append(nodo('h2', titulo), reporte(estado, tipo, true));
    }
    document.body.append(hoja);
    window.addEventListener('afterprint', () => hoja.remove(), { once: true });
    window.print();
  });
  abrirCaso();
  if (clave && !previo) estadoMsg('No se pudieron abrir las prácticas guardadas en este navegador.');

  let relojId;
  if (demo) {
    estadoMsg(mensajeAula);
    const previo = leer(claveDemo);
    const vence = Number.isFinite(previo) && previo > 0 ? previo : Date.now() + 180000;
    escribir(claveDemo, vence);
    raiz.dataset.demoVence = String(vence);
    const reloj = $('.mt-reloj');
    reloj.hidden = false;
    const tick = () => {
      const resto = Math.max(0, Math.ceil((vence - Date.now()) / 1000));
      reloj.textContent = 'Demo · ' + Math.floor(resto / 60) + ':' + String(resto % 60).padStart(2, '0');
      if (resto > 0) return;
      clearInterval(relojId);
      if (registro.length) {
        const resultado = $('[data-mc-resultado-final]');
        resultado.textContent = 'Resultado de tu práctica: ' + mxn(estado.resultados.utilidad) + ' MXN.';
        resultado.hidden = false;
      }
      raiz.setAttribute('data-demo-expirada', '');
      reloj.hidden = true;
      $('.mt-contenido').hidden = true;
      $('.mt-expirada').hidden = false;
      $('.mt-expirada h3').focus();
    };
    relojId = setInterval(tick, 250);
    tick();
  }
  return () => { clearInterval(relojId); control.abort(); raiz.remove(); };
}
