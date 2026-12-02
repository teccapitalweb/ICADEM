import { catalogo } from './mi-tienda-catalogo.js';
import { seguirDemo } from './demo-actividad.js';

const moneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const entero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
const demos = 'icadem:mi-tienda:demo-fin:v1';
const duracion = 180_000;
const pagina = 8;
const dias = 86_400_000;
const fechaLocal = (fecha = new Date()) =>
  new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const normal = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const centavos = n => Math.round(n * 100);
const format = n => moneda.format(n / 100);

function catalogoInicial() {
  return Object.entries(catalogo).flatMap(([grupo, filas]) => filas.map(([nombre, costo, precio, ventas]) =>
    ({ nombre, grupo, costo: centavos(costo), precio: centavos(precio), ventas })));
}

function leer(clave) {
  try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; }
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
  const clave = cuenta ? 'icadem:mi-tienda:lote:v1:' + cuenta : null;
  const guardado = clave ? leer(clave) : null;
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
  const base = productos.map(p => p.precio);
  const controlador = new AbortController();
  const raiz = nodo('div', null, 'mt');
  raiz.innerHTML = `
    <header class="mt-cabecera">
      <div><p class="mt-marca">ICADEM · Abarrotes</p><h2>Mi Tienda en Números</h2>
      <p>Descubre cuánto ganas con lo que vendes.</p></div>
      <span class="mt-reloj" hidden></span>
    </header>
    <div class="mt-expirada" hidden>
      <h3 tabindex="-1">Tu prueba terminó</h3>
      <p>En el aula puedes revisar tus precios, guardar tu catálogo y llevar tu control de fiado.</p>
      <div class="mt-acciones">
        <a class="mt-primario" href="#inscribete" data-destino="inscribete">Registrarme al curso</a>
        <button type="button" data-destino="herramienta">Volver al curso</button>
      </div>
    </div>
    <div class="mt-contenido">
      <div class="mt-resumen" aria-label="Proyección mensual">
        <div class="mt-kpi mt-destacado"><span>Ganancia bruta mensual</span><strong data-ganancia></strong><small data-cambio></small></div>
        <div class="mt-kpi"><span>Ventas del mes</span><strong data-ventas></strong><small>Con las unidades estimadas</small></div>
        <div class="mt-kpi"><span>Margen de la tienda</span><strong data-margen></strong><small>Antes de gastos fijos</small></div>
      </div>
      <div class="mt-pestanas" role="group" aria-label="Secciones de la herramienta">
        <button type="button" data-seccion="precios" aria-pressed="true">Productos y precios</button>
        <button type="button" data-seccion="fiado" aria-pressed="false">Control de fiado</button>
      </div>
      <section class="mt-precios" aria-label="Productos y precios">
        <div class="mt-editor mt-panel">
          <div class="mt-editor-titulo"><div><p class="mt-marca">Simulador de precios</p><h3 data-producto></h3></div><span class="mt-estado" data-estado></span></div>
          <p class="mt-nota">Edita un precio y mira arriba cuánto cambia tu ganancia mensual.</p>
          <div class="mt-campos">
            <label>Costo unitario <span>$ MXN</span><input id="mt-costo" type="number" inputmode="decimal" min="0" max="100000" step=".01" required></label>
            <label>Precio de venta <span>$ MXN</span><input id="mt-precio" type="number" inputmode="decimal" min=".01" max="100000" step=".01" required></label>
            <label>Unidades al mes<input id="mt-unidades" type="number" inputmode="numeric" min="0" max="100000" step="1" required></label>
            <label>Margen objetivo <span>%</span><input id="mt-meta" type="number" inputmode="numeric" min="1" max="90" step="1" required></label>
          </div>
          <p class="mt-sugerencia">Precio para alcanzar tu margen <strong data-sugerido></strong></p>
          <button type="button" data-aplicar>Usar precio sugerido</button>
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
      <section class="mt-panel mt-fiado" aria-label="Control de fiado" hidden>
        <div class="mt-editor-titulo"><h3>Control de fiado</h3><strong data-pendiente></strong></div>
        <p class="mt-nota">Registra saldos y anota un abono cuando te paguen.</p>
        <p class="mt-nota" data-fiado-nota></p>
        <form data-form-fiado>
          <div class="mt-campos">
            <label>Cliente o alias<input name="cliente" maxlength="50" required></label>
            <label>Importe en MXN<input name="saldo" type="number" inputmode="decimal" min=".01" max="100000" step=".01" required></label>
            <label>Fecha del fiado<input name="fecha" type="date" required></label>
          </div>
          <button type="submit" class="mt-primario">Registrar fiado</button>
        </form>
        <ul class="mt-lista" data-fiados></ul>
        <form class="mt-abono" data-form-abono hidden>
          <label>Abono en MXN<input name="abono" type="number" inputmode="decimal" min=".01" step=".01" required></label>
          <div class="mt-acciones"><button type="submit" class="mt-primario">Aplicar abono</button><button type="button" data-cancelar>Cancelar</button></div>
        </form>
      </section>
      <footer class="mt-acciones mt-pie">
        <button type="button" class="mt-primario" data-guardar>Guardar tienda</button>
        <button type="button" data-imprimir>Imprimir resumen</button>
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
    texto('[data-cambio]', totales.cambio ? (totales.cambio > 0 ? '+' : '') + format(totales.cambio) + ' por cambios de precio' : 'Ajusta un precio para comparar');
    const { sugerido, estado } = calculo(productos[indice], meta);
    texto('[data-estado]', estado);
    $('[data-estado]').className = 'mt-estado ' + estadoClase(estado);
    texto('[data-sugerido]', format(sugerido));
    const aplicar = $('[data-aplicar]');
    aplicar.disabled = sugerido > 10_000_000 || productos[indice].precio === sugerido;
    return totales;
  }

  function cargarEditor() {
    const p = productos[indice];
    texto('[data-producto]', p.nombre);
    $('#mt-costo').value = p.costo / 100;
    $('#mt-precio').value = p.precio / 100;
    $('#mt-unidades').value = p.ventas;
    $('#mt-meta').value = meta;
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
  texto('[data-fiado-nota]', demo ? 'Usa nombres ficticios durante la prueba.' : 'Puedes usar alias. Los saldos se guardan en este navegador.');
  const campos = ['#mt-costo', '#mt-precio', '#mt-unidades', '#mt-meta'].map($);
  const guardar = $('[data-guardar]');
  const imprimir = $('[data-imprimir]');
  guardar.disabled = imprimir.disabled = demo || !clave;
  if (demo) texto('[data-mensaje]', 'Guardar e imprimir están disponibles en el aula.');

  function actualizarEditor() {
    const valido = campos.every(campo => campo.validity.valid);
    if (valido) {
      const [costo, precio, ventas, objetivo] = campos.map(campo => campo.valueAsNumber);
      Object.assign(productos[indice], { costo: centavos(costo), precio: centavos(precio), ventas });
      meta = objetivo;
      mostrarResumen();
      mostrarProductos();
    }
    guardar.disabled = imprimir.disabled = !valido || demo || !clave;
  }

  for (const campo of campos) {
    escuchar(campo, 'input', actualizarEditor);
    escuchar(campo, 'blur', () => { if (!campo.validity.valid) campo.reportValidity(); });
  }
  escuchar($('[data-aplicar]'), 'click', () => {
    if (!campos.every(campo => campo.reportValidity())) return;
    $('#mt-precio').value = calculo(productos[indice], meta).sugerido / 100;
    actualizarEditor();
  });
  escuchar($('[data-productos]'), 'click', event => {
    const boton = event.target.closest('[data-producto-indice]');
    if (!boton) return;
    indice = Number(boton.dataset.productoIndice);
    cargarEditor();
    actualizarEditor();
    $('#mt-precio').focus();
  });
  for (const [selector, evento] of [['[data-buscar]', 'input'], ['[data-grupo]', 'change'], ['[data-estado-filtro]', 'change']]) {
    escuchar($(selector), evento, () => { inicio = 0; mostrarProductos(); });
  }
  escuchar($('[data-anterior]'), 'click', () => { inicio -= pagina; mostrarProductos(); });
  escuchar($('[data-siguiente]'), 'click', () => { inicio += pagina; mostrarProductos(); });
  escuchar($('.mt-pestanas'), 'click', event => {
    const boton = event.target.closest('[data-seccion]');
    if (!boton) return;
    const mostrarFiado = boton.dataset.seccion === 'fiado';
    for (const opcion of $('.mt-pestanas').children) opcion.setAttribute('aria-pressed', String(opcion === boton));
    $('.mt-fiado').hidden = !mostrarFiado;
    $('.mt-precios').hidden = mostrarFiado;
  });
  escuchar($('[data-form-fiado]'), 'submit', event => {
    event.preventDefault();
    const { cliente, saldo, fecha } = event.currentTarget.elements;
    if (!cliente.value.trim()) { cliente.focus(); return; }
    fiados.push({ cliente: cliente.value.trim(), saldo: centavos(saldo.valueAsNumber), fecha: fecha.value });
    event.currentTarget.reset();
    fecha.value = fechaLocal();
    cerrarAbono();
    mostrarFiados();
    texto('[data-mensaje]', demo ? 'Fiado añadido a la prueba.' : 'Fiado añadido. Guarda la tienda para conservarlo.');
  });
  escuchar($('[data-fiados]'), 'click', event => {
    const boton = event.target.closest('[data-abono-indice]');
    if (!boton) return;
    seleccionFiado = Number(boton.dataset.abonoIndice);
    const form = $('[data-form-abono]');
    form.hidden = false;
    form.elements.abono.max = fiados[seleccionFiado].saldo / 100;
    form.elements.abono.value = '';
    form.elements.abono.focus();
  });
  escuchar($('[data-form-abono]'), 'submit', event => {
    event.preventDefault();
    const f = fiados[seleccionFiado];
    if (!f) return;
    f.saldo -= centavos(event.currentTarget.elements.abono.valueAsNumber);
    if (!f.saldo) fiados.splice(seleccionFiado, 1);
    cerrarAbono();
    mostrarFiados();
    texto('[data-mensaje]', demo ? 'Abono aplicado en la prueba.' : 'Abono aplicado. Guarda la tienda para conservarlo.');
  });
  escuchar($('[data-cancelar]'), 'click', cerrarAbono);
  escuchar(guardar, 'click', () => {
    texto('[data-mensaje]', escribir(clave, { productos, meta, fiados }) ? 'Tienda guardada en este navegador.' : 'El navegador no permitió guardar la tienda.');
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
    const anterior = leer(demos);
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
  const acciones = 'button:is([data-aplicar],[data-producto-indice],[data-seccion],' +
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
