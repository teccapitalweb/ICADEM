import { catalogo } from './mi-tienda-catalogo.js';
import { seguirDemo } from './demo-actividad.js';
import { conGuardadoLocal } from './guardado-local.js?v=1';

const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const entero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
const demos = 'icadem:mi-tienda:demo-fin:v2';
const duracion = 180_000;
const pagina = 8;
const dias = 86_400_000;
const fechaLocal = (fecha = new Date()) =>
  new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const normal = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const centavos = n => Math.round(n * 100);
const format = n => moneda.format(n / 100);
const formatCambio = n => (n > 0 ? '+' : '') + format(n);

function catalogoInicial() {
  return Object.entries(catalogo).flatMap(([grupo, filas]) => filas.map(([nombre, costo, precio, ventas]) =>
    ({ nombre, grupo, costo: centavos(costo), precio: centavos(precio), ventas })));
}

function leer(clave) {
  let revision;
  try {
    revision = clave ? localStorage.getItem(clave) : null;
    return { revision, datos: JSON.parse(revision) };
  } catch {
    return { revision, datos: null, ilegible: typeof revision === 'string' };
  }
}

function escribir(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { return false; }
}

function nodo(tag, texto, clase) {
  const elemento = document.createElement(tag);
  if (texto != null) elemento.textContent = texto;
  if (clase) elemento.className = clase;
  return elemento;
}

function calculo({ costo, precio, ventas }, meta) {
  const gananciaUnitaria = precio - costo;
  const margen = gananciaUnitaria * 100 / precio;
  const sugerido = Math.max(1, Math.ceil((costo * 100) / (100 - meta)));
  const estado = gananciaUnitaria <= 0 ? 'Sin ganancia' : gananciaUnitaria * 100 < precio * meta ? 'Margen bajo' : 'Buen margen';
  return { margen, sugerido, estado, ganancia: gananciaUnitaria * ventas };
}

export function montarMiTienda(contenedor, { demo = false, cuenta } = {}) {
  const clave = !demo && cuenta ? 'icadem:mi-tienda:lote:v1:' + cuenta : null;
  const inicial = leer(clave);
  const guardado = inicial.datos;
  const tiendaIlegible = inicial.ilegible || (typeof inicial.revision === 'string' &&
    (!guardado || typeof guardado !== 'object' || Array.isArray(guardado)));
  let revision = inicial.revision;
  const productos = catalogoInicial();
  if (Array.isArray(guardado?.productos)) {
    for (const [i, producto] of productos.entries()) {
      const datos = guardado.productos[i];
      if (datos?.nombre === producto.nombre && ['costo', 'precio', 'ventas'].every(k =>
        Number.isSafeInteger(datos[k]) && datos[k] >= 0 && datos[k] <= 10_000_000) && datos.precio > 0) {
        Object.assign(producto, { costo: datos.costo, precio: datos.precio, ventas: datos.ventas });
      }
    }
  }
  const fiados = Array.isArray(guardado?.fiados) ? guardado.fiados.filter(f =>
    typeof f?.cliente === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.fecha) &&
    Number.isSafeInteger(f.saldo) && f.saldo > 0 && f.saldo <= 10_000_000) : [];
  if (demo) fiados.push({ cliente: 'Cliente de ejemplo', saldo: 18500, fecha: fechaLocal(new Date(Date.now() - 8 * dias)) });
  const aceptada = Number(guardado?.meta);
  let meta = Number.isInteger(aceptada) && aceptada >= 1 && aceptada <= 90 ? aceptada : 25;
  let indice = 0;
  let inicio = 0;
  let seleccionFiado = -1;
  let viendoFiado = false;
  let editorValido = true;
  const base = productos.map(p => p.precio);
  const controlador = new AbortController();
  const raiz = nodo('div', null, 'mt');
  raiz.innerHTML = `
    <header class="mt-cabecera">
      <div><p class="mt-marca">ICADEM · Abarrotes</p><h2>Mi Tienda en Números</h2>
      <p>Prueba un precio y compara cuánto ganarías al mes.</p></div>
      <span class="mt-reloj" hidden></span>
    </header>
    <div class="mt-expirada" hidden>
      <h3 tabindex="-1">Tu prueba terminó</h3>
      <p class="mt-expirada-resultado" data-expirada-resultado hidden></p>
      <p>En el aula puedes revisar tus precios, guardar tu catálogo y llevar tu control de fiado.</p>
      <div class="mt-acciones">
        <a class="mt-primario" href="#inscribete" data-destino="inscribete">Ver precio e inscripción</a>
        <button type="button" data-destino="herramienta">Volver al curso</button>
      </div>
    </div>
    <div class="mt-contenido">
      <div class="mt-pestanas" role="group" aria-label="Secciones de la herramienta">
        <button type="button" data-seccion="precios" aria-pressed="true" aria-controls="mt-productos">Productos y precios</button>
        <button type="button" data-seccion="fiado" aria-pressed="false" aria-controls="mt-fiado">Control de fiado</button>
      </div>
      <section class="mt-precios" id="mt-productos" aria-label="Productos y precios">
        <div class="mt-editor mt-panel">
          <div class="mt-editor-titulo"><div><p class="mt-marca">Simulador de precios</p><h3 data-producto tabindex="-1"></h3></div><span class="mt-estado" data-estado></span></div>
          <div class="mt-comparar">
            <p class="mt-nota">Prueba subir $1 o escribe el precio que quieras comparar.</p>
            <button class="mt-primario" type="button" data-probar-precio>Subir $1 al precio</button>
            <div class="mt-comparacion">
              <h4>Ganancia bruta mensual del producto</h4>
              <span>Con el precio inicial <strong data-antes></strong></span>
              <span>Con el precio actual <strong data-despues></strong></span>
              <p data-diferencia role="status"></p>
            </div>
          </div>
          <div class="mt-campos">
            <label>Costo unitario <span>$ MXN</span><input id="mt-costo" type="number" inputmode="decimal" min="0" max="100000" step=".01" aria-describedby="mt-validacion" required></label>
            <label>Precio de venta <span>$ MXN</span><input id="mt-precio" type="number" inputmode="decimal" min=".01" max="100000" step=".01" aria-describedby="mt-validacion" required></label>
            <label>Unidades al mes<input id="mt-unidades" type="number" inputmode="numeric" min="0" max="100000" step="1" aria-describedby="mt-validacion" required></label>
            <label>Margen objetivo <span>%</span><input id="mt-meta" type="number" inputmode="numeric" min="1" max="90" step="1" aria-describedby="mt-validacion" required></label>
          </div>
          <p class="mt-nota mt-error" id="mt-validacion" role="status" hidden></p>
          <p class="mt-sugerencia">Precio para alcanzar tu margen <strong data-sugerido></strong></p>
          <button type="button" data-aplicar>Usar precio sugerido</button>
          <a class="mt-ver-curso" href="#inscribete" data-destino="inscribete" data-demo-acceso hidden>Ver precio y acceso al curso</a>
        </div>
        <div class="mt-resumen" aria-label="Proyección mensual de toda la tienda">
          <div class="mt-kpi mt-destacado"><span>Ganancia bruta de la tienda</span><strong data-ganancia></strong><small data-cambio></small></div>
          <div class="mt-kpi"><span>Ventas del mes</span><strong data-ventas></strong><small>Con las unidades estimadas</small></div>
          <div class="mt-kpi"><span>Margen de la tienda</span><strong data-margen></strong><small>Antes de gastos fijos</small></div>
        </div>
        <div class="mt-panel mt-catalogo">
          <div class="mt-editor-titulo"><h3>Mapa de productos</h3><span class="mt-nota" data-total></span></div>
          <div class="mt-filtros">
            <label>Buscar producto<input type="search" placeholder="Ej. aceite" data-buscar></label>
            <label>Categoría<select data-grupo><option value="">Todas</option></select></label>
            <label>Rentabilidad<select data-estado-filtro><option value="">Todos</option><option>Buen margen</option><option>Margen bajo</option><option>Sin ganancia</option></select></label>
          </div>
          <ul class="mt-lista" data-productos></ul>
          <div class="mt-pagina"><button type="button" data-anterior>Anterior</button><span data-pagina aria-live="polite"></span><button type="button" data-siguiente>Siguiente</button></div>
          <p class="mt-nota">El catálogo inicial usa valores de práctica en MXN. El margen se calcula sobre el precio de venta.</p>
        </div>
      </section>
      <section class="mt-panel mt-fiado" id="mt-fiado" aria-label="Control de fiado" hidden>
        <div class="mt-editor-titulo"><h3>Control de fiado</h3><strong data-pendiente></strong></div>
        <p class="mt-nota">Registra saldos y anota un abono cuando te paguen.</p>
        <p class="mt-nota" data-fiado-nota></p>
        <form data-form-fiado>
          <div class="mt-campos">
            <label>Cliente o alias<input name="cliente" maxlength="50" pattern=".*\\S.*" title="Escribe un nombre o alias" required></label>
            <label>Importe en MXN<input name="saldo" type="number" inputmode="decimal" min=".01" max="100000" step=".01" required></label>
            <label>Fecha del fiado<input name="fecha" type="date" required></label>
          </div>
          <button type="submit" class="mt-primario">Registrar fiado</button>
        </form>
        <p class="mt-nota mt-estado-fiado" tabindex="-1" role="status" data-fiado-mensaje hidden></p>
        <ul class="mt-lista" data-fiados></ul>
        <form class="mt-abono" data-form-abono hidden>
          <h4 tabindex="-1" data-abono-titulo></h4>
          <p class="mt-nota" data-abono-saldo></p>
          <label>Abono en MXN<input name="abono" type="number" inputmode="decimal" min=".01" step=".01" required></label>
          <div class="mt-acciones"><button type="submit" class="mt-primario">Aplicar abono</button><button type="button" data-cancelar>Cancelar</button></div>
        </form>
      </section>
      <footer class="mt-pie">
        <p data-guardar-nota></p>
        <div class="mt-acciones" data-guardar-acciones>
          <button type="button" class="mt-primario" data-guardar>Guardar tienda</button>
          <button type="button" data-imprimir>Imprimir resumen</button>
        </div>
        <span role="status" data-mensaje></span>
      </footer>
    </div>`;
  contenedor.replaceChildren(raiz);
  const $ = selector => raiz.querySelector(selector);
  const texto = (selector, valor) => { $(selector).textContent = valor; };
  const escuchar = (elemento, evento, fn) => elemento.addEventListener(evento, fn, { signal: controlador.signal });

  function estadoClase(estado) {
    return { 'Buen margen': 'bueno', 'Margen bajo': 'bajo', 'Sin ganancia': 'perdida' }[estado];
  }

  function mostrarProductos() {
    const consulta = normal($('[data-buscar]').value.trim());
    const filtrados = productos.map((producto, i) => ({ producto, i, ...calculo(producto, meta) })).filter(({ producto, estado }) =>
      normal(producto.nombre).includes(consulta) && (!$('[data-grupo]').value || producto.grupo === $('[data-grupo]').value) &&
      (!$('[data-estado-filtro]').value || estado === $('[data-estado-filtro]').value));
    inicio = Math.min(inicio, Math.max(0, Math.ceil(filtrados.length / pagina) - 1) * pagina);
    const filas = filtrados.slice(inicio, inicio + pagina).map(({ producto, i, margen, estado }) => {
      const item = nodo('li');
      const boton = nodo('button', null, 'mt-producto');
      boton.type = 'button';
      boton.dataset.productoIndice = i;
      boton.setAttribute('aria-pressed', String(i === indice));
      const nombre = nodo('span', null, 'mt-nombre');
      nombre.append(nodo('strong', producto.nombre), nodo('small', producto.grupo + ' · ' + format(producto.precio)));
      boton.append(nombre, nodo('span', estado + ' · ' + entero.format(margen) + '%', 'mt-estado ' + estadoClase(estado)));
      item.append(boton);
      return item;
    });
    $('[data-productos]').replaceChildren(...(filas.length ? filas : [nodo('li', 'No hay productos con ese filtro.', 'mt-vacio')]));
    texto('[data-total]', productos.length + ' productos');
    texto('[data-pagina]', filtrados.length ? (inicio + 1) + '–' + (inicio + filas.length) + ' de ' + filtrados.length : '0 resultados');
    $('[data-anterior]').disabled = inicio === 0;
    $('[data-siguiente]').disabled = inicio + pagina >= filtrados.length;
  }

  function mostrarResumen() {
    const totales = productos.reduce((total, p, i) => {
      total.venta += p.precio * p.ventas;
      total.ganancia += (p.precio - p.costo) * p.ventas;
      total.cambio += (p.precio - base[i]) * p.ventas;
      return total;
    }, { venta: 0, ganancia: 0, cambio: 0 });
    texto('[data-ganancia]', format(totales.ganancia));
    texto('[data-ventas]', format(totales.venta));
    texto('[data-margen]', entero.format(totales.venta ? totales.ganancia / totales.venta * 100 : 0) + '%');
    texto('[data-cambio]', totales.cambio ? formatCambio(totales.cambio) + ' con los cambios de precio' : 'Ajusta un precio para comparar');
    const { sugerido, estado } = calculo(productos[indice], meta);
    texto('[data-estado]', estado);
    $('[data-estado]').className = 'mt-estado ' + estadoClase(estado);
    texto('[data-sugerido]', format(sugerido));
    const { costo, precio, ventas } = productos[indice];
    const cambio = (precio - base[indice]) * ventas;
    texto('[data-antes]', format((base[indice] - costo) * ventas));
    texto('[data-despues]', format((precio - costo) * ventas));
    const diferencia = $('[data-diferencia]');
    diferencia.dataset.efecto = cambio > 0 ? 'positivo' : cambio < 0 ? 'negativo' : 'igual';
    const mensaje = cambio ? formatCambio(cambio) + ' al mes' : 'Sin cambio en la ganancia mensual';
    if (diferencia.textContent !== mensaje) diferencia.textContent = mensaje;
    $('[data-aplicar]').disabled = !editorValido || sugerido > 10_000_000 || precio === sugerido;
    $('[data-probar-precio]').disabled = !editorValido || precio > 9_999_900;
    return totales;
  }

  function cargarEditor() {
    const p = productos[indice];
    texto('[data-producto]', p.nombre);
    $('#mt-costo').value = p.costo / 100;
    $('#mt-precio').value = p.precio / 100;
    $('#mt-unidades').value = p.ventas;
    $('#mt-meta').value = meta;
    validarEditor();
    mostrarResumen();
    mostrarProductos();
  }

  function cerrarAbono() {
    seleccionFiado = -1;
    $('[data-form-abono]').hidden = true;
    $('[data-form-abono]').reset();
  }

  function mostrarFiados() {
    const total = fiados.reduce((sum, f) => sum + f.saldo, 0);
    texto('[data-pendiente]', format(total) + ' por cobrar');
    const hoy = Date.parse(fechaLocal());
    const filas = fiados.map((f, i) => {
      const fila = nodo('li', null, 'mt-deuda');
      const datos = nodo('span', null, 'mt-nombre');
      const antiguedad = Math.max(0, Math.round((hoy - Date.parse(f.fecha)) / dias));
      datos.append(nodo('strong', f.cliente), nodo('small', f.fecha + ' · ' + (antiguedad === 1 ? '1 día' : antiguedad + ' días')));
      const boton = nodo('button', 'Abonar');
      boton.type = 'button';
      boton.dataset.abonoIndice = i;
      boton.setAttribute('aria-label', 'Abonar a ' + f.cliente);
      fila.append(datos, nodo('strong', format(f.saldo)), boton);
      return fila;
    });
    $('[data-fiados]').replaceChildren(...(filas.length ? filas : [nodo('li', 'Todavía no hay saldos pendientes.', 'mt-vacio')]));
  }

  const grupo = $('[data-grupo]');
  for (const categoria of Object.keys(catalogo)) grupo.append(new Option(categoria));
  $('[data-form-fiado]').elements.fecha.max = fechaLocal();
  $('[data-form-fiado]').elements.fecha.value = fechaLocal();
  texto('[data-fiado-nota]', demo ? 'Usa nombres ficticios durante la prueba.' : 'Usa un alias y guarda la tienda para conservar tus saldos en este navegador.');
  const campos = ['#mt-costo', '#mt-precio', '#mt-unidades', '#mt-meta'].map($);
  const guardar = $('[data-guardar]');
  const imprimir = $('[data-imprimir]');
  $('[data-demo-acceso]').hidden = !demo;
  $('[data-guardar-acciones]').hidden = demo || !clave;
  texto('[data-guardar-nota]', demo ? 'En el aula puedes guardar tu tienda e imprimir el resumen.' :
    'Recupera tus datos al volver con esta cuenta en el mismo navegador.');

  function validarEditor() {
    editorValido = true;
    for (const campo of campos) {
      const valido = campo.validity.valid;
      campo.setAttribute('aria-invalid', String(!valido));
      editorValido &&= valido;
    }
    const aviso = $('#mt-validacion');
    aviso.hidden = editorValido;
    aviso.textContent = editorValido ? '' : 'Corrige los campos marcados para actualizar el resultado.';
    guardar.disabled = imprimir.disabled = demo || !clave || (!editorValido && !viendoFiado);
    return editorValido;
  }

  function actualizarEditor() {
    if (!validarEditor()) {
      $('[data-aplicar]').disabled = $('[data-probar-precio]').disabled = true;
      return;
    }
    const [costo, precio, ventas, objetivo] = campos.map(campo => campo.valueAsNumber);
    const p = productos[indice];
    if (!demo && clave && (p.costo !== centavos(costo) || p.precio !== centavos(precio) || p.ventas !== ventas || meta !== objetivo)) {
      texto('[data-mensaje]', 'Tienes cambios sin guardar.');
    }
    Object.assign(p, { costo: centavos(costo), precio: centavos(precio), ventas });
    meta = objetivo;
    mostrarResumen();
    mostrarProductos();
  }

  for (const campo of campos) escuchar(campo, 'input', actualizarEditor);
  escuchar($('[data-probar-precio]'), 'click', () => {
    $('#mt-precio').value = (productos[indice].precio + 100) / 100;
    actualizarEditor();
  });
  escuchar($('[data-aplicar]'), 'click', () => {
    $('#mt-precio').value = calculo(productos[indice], meta).sugerido / 100;
    actualizarEditor();
  });
  escuchar($('[data-productos]'), 'click', event => {
    const boton = event.target.closest('[data-producto-indice]');
    if (!boton) return;
    indice = Number(boton.dataset.productoIndice);
    cargarEditor();
    $('[data-producto]').focus();
  });
  for (const [selector, evento] of [['[data-buscar]', 'input'], ['[data-grupo]', 'change'], ['[data-estado-filtro]', 'change']]) {
    escuchar($(selector), evento, () => { inicio = 0; mostrarProductos(); });
  }
  escuchar($('[data-anterior]'), 'click', () => { inicio -= pagina; mostrarProductos(); });
  escuchar($('[data-siguiente]'), 'click', () => { inicio += pagina; mostrarProductos(); });
  escuchar($('.mt-pestanas'), 'click', event => {
    const boton = event.target.closest('[data-seccion]');
    if (!boton) return;
    viendoFiado = boton.dataset.seccion === 'fiado';
    for (const opcion of $('.mt-pestanas').children) opcion.setAttribute('aria-pressed', String(opcion === boton));
    $('.mt-fiado').hidden = !viendoFiado;
    $('.mt-precios').hidden = viendoFiado;
    validarEditor();
  });

  function avisarFiado(mensaje) {
    const aviso = $('[data-fiado-mensaje]');
    aviso.hidden = false;
    aviso.textContent = mensaje;
    aviso.focus();
    if (!demo && clave) texto('[data-mensaje]', 'Tienes cambios sin guardar.');
  }

  escuchar($('[data-form-fiado]'), 'submit', event => {
    event.preventDefault();
    const { cliente, saldo, fecha } = event.currentTarget.elements;
    if (!cliente.value.trim()) { cliente.focus(); return; }
    const nombre = cliente.value.trim();
    const importe = centavos(saldo.valueAsNumber);
    fiados.push({ cliente: nombre, saldo: importe, fecha: fecha.value });
    event.currentTarget.reset();
    fecha.value = fechaLocal();
    cerrarAbono();
    mostrarFiados();
    avisarFiado('Fiado registrado para ' + nombre + ' por ' + format(importe) + '.');
  });
  escuchar($('[data-fiados]'), 'click', event => {
    const boton = event.target.closest('[data-abono-indice]');
    if (!boton) return;
    seleccionFiado = Number(boton.dataset.abonoIndice);
    const form = $('[data-form-abono]');
    form.hidden = false;
    const f = fiados[seleccionFiado];
    texto('[data-abono-titulo]', 'Abono de ' + f.cliente);
    texto('[data-abono-saldo]', 'Saldo pendiente ' + format(f.saldo));
    form.elements.abono.max = f.saldo / 100;
    form.elements.abono.value = '';
    $('[data-abono-titulo]').focus();
  });
  escuchar($('[data-form-abono]'), 'submit', event => {
    event.preventDefault();
    const f = fiados[seleccionFiado];
    if (!f) return;
    const abono = centavos(event.currentTarget.elements.abono.valueAsNumber);
    f.saldo -= abono;
    if (!f.saldo) fiados.splice(seleccionFiado, 1);
    cerrarAbono();
    mostrarFiados();
    avisarFiado(f.cliente + ' abonó ' + format(abono) + '. ' + (f.saldo ? 'Saldo ' + format(f.saldo) + '.' : 'Saldo liquidado.'));
  });
  escuchar($('[data-cancelar]'), 'click', () => {
    const activo = $('[data-abono-indice="' + seleccionFiado + '"]');
    cerrarAbono();
    activo?.focus();
  });
  escuchar(guardar, 'click', async () => {
    if (!clave) return;
    if (tiendaIlegible) {
      texto('[data-mensaje]', 'El guardado anterior no se pudo leer. Conservamos la copia original.');
      return;
    }
    const siguiente = JSON.stringify({ productos, meta, fiados });
    const validoAlGuardar = editorValido;
    let mensaje;
    try {
      mensaje = await conGuardadoLocal(clave, () => {
        if (controlador.signal.aborted) return;
        if (localStorage.getItem(clave) !== revision) {
          return 'Otra pestaña guardó cambios más recientes. Tus cambios siguen aquí. Abre el aula en otra pestaña para ver la tienda guardada.';
        }
        localStorage.setItem(clave, siguiente);
        revision = siguiente;
        if (siguiente !== JSON.stringify({ productos, meta, fiados })) {
          return 'Tienda guardada. Los cambios más recientes siguen pendientes.';
        }
        return validoAlGuardar ? 'Tienda guardada en este navegador.' :
          'Guardamos los datos válidos. Revisa el campo marcado en Productos.';
      });
    } catch {
      mensaje = 'El navegador no permitió guardar la tienda.';
    }
    if (!controlador.signal.aborted && mensaje) texto('[data-mensaje]', mensaje);
  });
  escuchar(imprimir, 'click', () => {
    const valores = mostrarResumen();
    const resumen = nodo('article', null, 'mt-impresion');
    resumen.append(nodo('h1', 'Mi Tienda en Números'), nodo('p', fechaLocal() + ' · Resumen mensual'),
      nodo('p', 'Ventas: ' + format(valores.venta) + ' · Ganancia bruta: ' + format(valores.ganancia)),
      nodo('p', 'Saldo de fiados: ' + format(fiados.reduce((sum, f) => sum + f.saldo, 0))));
    const tabla = nodo('table');
    const cabecera = tabla.createTHead().insertRow();
    for (const titulo of ['Producto', 'Costo', 'Precio', 'Unidades', 'Ganancia estimada']) cabecera.append(nodo('th', titulo));
    const cuerpo = tabla.createTBody();
    for (const p of productos) {
      const fila = cuerpo.insertRow();
      for (const valor of [p.nombre, format(p.costo), format(p.precio), p.ventas, format(calculo(p, meta).ganancia)]) fila.append(nodo('td', valor));
    }
    resumen.append(tabla);
    document.body.append(resumen);
    window.addEventListener('afterprint', () => resumen.remove(), { once: true });
    window.print();
  });
  cargarEditor();
  mostrarFiados();

  let intervalo;
  if (demo) {
    const anterior = leer(demos).datos;
    const vence = Number.isFinite(anterior) && anterior > 0 ? anterior : Date.now() + duracion;
    escribir(demos, vence);
    raiz.dataset.demoVence = String(vence);
    const reloj = $('.mt-reloj');
    reloj.hidden = false;
    const tick = () => {
      const restante = Math.max(0, Math.ceil((vence - Date.now()) / 1000));
      if (restante > 0) {
        reloj.textContent = 'Demo · ' + Math.floor(restante / 60) + ':' + String(restante % 60).padStart(2, '0');
        return;
      }
      clearInterval(intervalo);
      reloj.hidden = true;
      const { cambio } = mostrarResumen();
      if (cambio) {
        const resultado = $('[data-expirada-resultado]');
        resultado.textContent = 'Tu simulación cambió la ganancia bruta de la tienda ' + formatCambio(cambio) + ' al mes.';
        resultado.hidden = false;
      }
      raiz.setAttribute('data-demo-expirada', '');
      $('.mt-contenido').hidden = true;
      $('.mt-expirada').hidden = false;
      $('.mt-expirada h3').focus();
    };
    intervalo = setInterval(tick, 250);
    tick();
  }
  return () => { clearInterval(intervalo); controlador.abort(); raiz.remove(); };
}

export function conectarDemoMiTienda() {
  const dialogo = document.querySelector('#mt-demo');
  if (!dialogo) return;
  const abrir = document.querySelector('[data-mt-abrir]');
  const cerrar = dialogo.querySelector('[data-mt-volver]');
  const contenedor = dialogo.querySelector('[data-mt-contenedor]');
  const acciones = 'button:is([data-probar-precio],[data-aplicar],[data-producto-indice],[data-seccion],' +
    '[data-anterior],[data-siguiente],[data-abono-indice],[type="submit"])';
  let desmontar;
  let cerrarMedicion;
  let overflow;
  const regresar = destino => {
    dialogo.close();
    location.hash = destino;
    document.getElementById(destino)?.scrollIntoView({ block: 'start' });
  };
  abrir.addEventListener('click', () => {
    if (dialogo.open) return;
    dialogo.showModal();
    dialogo.scrollTop = 0;
    overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    desmontar = montarMiTienda(contenedor, { demo: true });
    cerrarMedicion = seguirDemo(contenedor, 'abarrotes', acciones);
  });
  cerrar.addEventListener('click', () => regresar('herramienta'));
  dialogo.addEventListener('click', event => {
    const destino = event.target.closest('[data-destino]')?.dataset.destino;
    if (!destino) return;
    event.preventDefault();
    regresar(destino);
  });
  dialogo.addEventListener('close', () => {
    cerrarMedicion?.();
    cerrarMedicion = undefined;
    desmontar?.();
    document.body.style.overflow = overflow;
  });
  abrir.disabled = false;
}

conectarDemoMiTienda();
