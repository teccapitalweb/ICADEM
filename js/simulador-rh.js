import { calcularBaja, causas, salarioIntegradoValido } from './simulador-rh-calculo.js?v=2';
import { conGuardadoLocal } from './guardado-local.js?v=1';

const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const numero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 });
const calendario = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const mxn = centavos => dinero.format(centavos / 100);
const fecha = iso => calendario.format(new Date(iso + 'T00:00:00Z'));
const claveDemo = 'icadem:simulador-rh:demo:v2';
const claveBorrador = 'icadem:simulador-rh:borrador:v1';
const ejemplo = {
  causa: 'renuncia', zona: 'general', ingreso: '2023-03-15', corte: '2026-09-30', salario: 550,
  diasPendientes: 5, vacacionesPendientes: 2, vacacionesAnticipadas: 0, vacacionesContrato: 0,
  aguinaldoAnual: 15, primaVacacional: 25, integrado: 0, diasSinAguinaldo: 0, aguinaldoPagado: 0,
  exentoPrimaUsado: 0, exentoAguinaldoUsado: 0, veinteDias: false,
};
const alcance = 'Ejercicio de México, sector privado, con salario fijo y corte/pago en 2026. Importes brutos, sin retención de ISR, deducciones, salarios caídos ni intereses.';
const fuentes = [
  ['Ley Federal del Trabajo', 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf'],
  ['SAT · ISR y nómina', 'https://www.sat.gob.mx/cs/Satellite?blobcol=urldata&blobkey=id&blobtable=MungoBlobs&blobwhere=1461175070298&ssbinary=true#page=7'],
  ['INEGI · UMA 2026', 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/uma/UMA2026.pdf'],
  ['CONASAMI · Salarios mínimos 2026', 'https://www.gob.mx/cms/uploads/attachment/file/1041076/Tabla_de_Salarios_M_nimos_2026.pdf'],
];

function leerRegistro(clave) {
  try { return localStorage.getItem(clave); } catch { return undefined; }
}

function decodificar(registro) {
  try { return JSON.parse(registro); } catch { return null; }
}

function guardar(clave, datos) {
  try { localStorage.setItem(clave, JSON.stringify(datos)); return true; } catch { return false; }
}

function leerBorrador(vence) {
  try {
    const borrador = JSON.parse(sessionStorage.getItem(claveBorrador));
    if (borrador?.vence === vence) return borrador;
  } catch { /* El cálculo funciona también con el almacenamiento bloqueado. */ }
  return null;
}

function guardarBorrador(datos) {
  try { sessionStorage.setItem(claveBorrador, JSON.stringify(datos)); } catch { /* Temporal y opcional. */ }
}

function nodo(etiqueta, contenido, clase) {
  const n = document.createElement(etiqueta);
  if (contenido != null) n.textContent = contenido;
  if (clase) n.className = clase;
  return n;
}

function campo(nombre, titulo, min, max, paso = '1') {
  return `<label>${titulo}<input name="${nombre}" type="number" inputmode="${paso === '1' ? 'numeric' : 'decimal'}" min="${min}" max="${max}" step="${paso}" required></label>`;
}

export function montarSimuladorRH(contenedor, { demo = false, cuenta } = {}) {
  const clave = !demo && cuenta ? 'icadem:simulador-rh:caso:v1:' + cuenta : null;
  const ctrl = new AbortController();
  const raiz = nodo('div', null, 'mt rh-simulador');
  if (demo) raiz.classList.add('rh-simulador-demo');
  const opciones = Object.entries(causas).map(([clave, titulo]) => `<option value="${clave}">${titulo}</option>`).join('');
  raiz.innerHTML = `
    <header class="mt-cabecera rh-cabecera">
      <div><p class="mt-marca">ICADEM · Auxiliar de Recursos Humanos</p>
      <h2>Finiquito, Liquidación y Aguinaldo</h2>
      <p>Práctica con datos de México de 2026. Importes estimados en MXN antes de retenciones.</p></div>
      <span class="mt-reloj" hidden></span>
    </header>
    <section class="mt-expirada" hidden>
      <h3 tabindex="-1">Tu prueba terminó</h3>
      <p class="rh-ultimo" data-rh-ultimo hidden>Último total bruto estimado <strong data-rh-final></strong></p>
      <p>Con el acceso al curso puedes seguir practicando, guardar un caso e imprimir el desglose.</p>
      <div class="mt-acciones">
        <a class="mt-primario" href="#inscripcion" data-rh-destino="inscripcion">Ver acceso al curso</a>
        <button type="button" data-rh-destino="herramienta">Volver al curso</button>
      </div>
    </section>
    <div class="mt-contenido">
      <div class="rh-resumen" aria-label="Resumen del cálculo">
        <div><span>Total bruto estimado</span><strong data-rh-bruto></strong></div>
        <button type="button" data-rh-ver-desglose>Ver desglose</button>
      </div>
      <div class="rh-columnas">
        <form class="mt-panel rh-captura" aria-label="Datos del caso" tabindex="-1">
          <h3>Datos del caso</h3>
          <p class="rh-guia">Cambia el salario diario y mira cómo se actualiza el total.${demo ? ' Usa datos ficticios durante la prueba.' : ''}</p>
          <div class="mt-campos rh-esenciales">
            ${campo('salario', 'Salario diario bruto (MXN)', '.01', '100000', '.01')}
            <div data-baja>${campo('diasPendientes', 'Días de salario pendientes', 0, 366)}</div>
            <label class="rh-tipo">Tipo de cálculo<select name="causa">${opciones}</select></label>
            <label class="rh-zona" data-baja>Zona de salario mínimo<select name="zona"><option value="general">General</option><option value="frontera">Frontera norte</option></select></label>
            <label>Fecha de ingreso<input name="ingreso" type="date" min="1960-01-01" max="2026-12-31" required></label>
            <label>Último día trabajado<input name="corte" type="date" min="2026-01-01" max="2026-12-31" required></label>
          </div>
          <details class="rh-ajustes">
            <summary>Prestaciones y pagos previos</summary>
            <div class="mt-campos">
              ${campo('aguinaldoAnual', 'Días de aguinaldo anual', 15, 150)}
              ${campo('diasSinAguinaldo', 'Días no computables en 2026', 0, 365)}
              ${campo('aguinaldoPagado', 'Aguinaldo ya pagado (MXN)', 0, '15000000', '.01')}
              ${campo('exentoAguinaldoUsado', 'Exención de aguinaldo ya usada (MXN)', 0, '4000', '.01')}
              <div data-baja>${campo('vacacionesPendientes', 'Días de ciclos anteriores aún pendientes', 0, 365, '.01')}</div>
              <div data-baja>${campo('vacacionesAnticipadas', 'Días del ciclo actual ya disfrutados', 0, 365, '.01')}</div>
              <div data-baja>${campo('vacacionesContrato', 'Días anuales por contrato (0 = mínimo legal)', 0, 365)}</div>
              <div data-baja>${campo('primaVacacional', 'Prima vacacional (%)', 25, 200, '.01')}</div>
              <div data-baja>${campo('exentoPrimaUsado', 'Exención de prima ya usada (MXN)', 0, '2000', '.01')}</div>
              <div data-indemnizacion>${campo('integrado', 'Salario diario integrado (0 = estimar)', 0, '200000', '.01')}</div>
            </div>
          </details>
          <label data-indemnizacion class="rh-checkbox"><input type="checkbox" name="veinteDias"><span>Incluir 20 días por año cuando el supuesto legal esté confirmado. Aplica al ejercicio de contrato indeterminado.</span></label>
          <div class="mt-acciones"><button type="button" data-rh-ejemplo>Restaurar ejemplo</button></div>
          <p class="mt-nota rh-error" role="status" data-rh-error id="rh-campo-error" hidden></p>
        </form>
        <section class="mt-panel rh-desglose" aria-label="Desglose por concepto" tabindex="-1">
          <div class="rh-desglose-titulo">
            <h3>Desglose por concepto</h3>
            <button type="button" data-rh-editar>Editar datos</button>
          </div>
          <div class="rh-totales">
            <div class="mt-kpi"><span>Parte exenta estimada</span><strong data-rh-exento></strong></div>
            <div class="mt-kpi"><span>Parte gravada estimada</span><strong data-rh-gravado></strong></div>
          </div>
          <div class="rh-tiempo" data-rh-tiempo>
            <span><small>Ingreso</small><strong data-rh-ingreso></strong></span>
            <span><small>Corte</small><strong data-rh-corte></strong></span>
          </div>
          <p class="mt-nota" data-rh-antiguedad></p>
          <ul class="mt-lista rh-conceptos" data-rh-conceptos></ul>
          <p class="mt-nota" data-rh-bases></p>
          ${demo ? '<a class="mt-primario rh-ver-acceso" href="#inscripcion" data-rh-destino="inscripcion">Ver acceso al curso</a>' : ''}
        </section>
      </div>
      <div class="mt-panel rh-fuentes">
        <p class="mt-nota">${alcance} Verifica los datos y supuestos antes de usar el cálculo en nómina.</p>
        <details><summary>Fuentes y criterios</summary>
          <p class="mt-nota">LFT, artículos 48–50, 76–80, 87, 89, 162 y 485–486. LISR, artículo 93. La exención de separación es compartida por los conceptos de esa categoría. El salario integrado estimado incluye aguinaldo y prima vacacional. En el saldo anterior de vacaciones registra los días completos de ciclos concluidos que sigan sin pagarse.</p>
          <ul></ul>
        </details>
      </div>
      ${demo ? '' : `<footer class="mt-acciones mt-pie">
        <button type="button" class="mt-primario" data-rh-guardar>Guardar caso</button>
        <button type="button" data-rh-imprimir>Imprimir o guardar PDF</button>
        <span role="status" data-rh-mensaje></span>
      </footer>`}
    </div>`;
  contenedor.replaceChildren(raiz);
  const $ = selector => raiz.querySelector(selector);
  const texto = (selector, valor) => { $(selector).textContent = valor; };
  const escuchar = (n, evento, func) => n.addEventListener(evento, func, { signal: ctrl.signal });
  const form = $('.rh-captura');
  const botonGuardar = $('[data-rh-guardar]');
  const imprimir = $('[data-rh-imprimir]');
  const resumenAccion = $('[data-rh-ver-desglose]');
  const alerta = $('[data-rh-error]');
  const anterior = demo ? decodificar(leerRegistro(claveDemo)) : null;
  let guardadoEnNavegador = clave ? leerRegistro(clave) : null;
  const casoAnterior = decodificar(guardadoEnNavegador);
  const casoIlegible = typeof guardadoEnNavegador === 'string' &&
    (!casoAnterior || typeof casoAnterior !== 'object' || Array.isArray(casoAnterior));
  const vence = Number.isFinite(anterior) && anterior > 0 ? anterior : Date.now() + 180000;
  const borrador = demo && leerBorrador(vence);
  let ultimo = Number.isSafeInteger(borrador?.total) ? borrador.total : null;
  let campoError;
  let datos;
  let resultado;
  for (const [titulo, url] of fuentes) {
    const enlace = nodo('a', titulo);
    enlace.href = url;
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    const item = nodo('li');
    item.append(enlace);
    $('.rh-fuentes ul').append(item);
  }

  function cargar(valores, desdeBorrador = false) {
    for (const [nombre, base] of Object.entries(ejemplo)) {
      const input = form.elements.namedItem(nombre);
      const valor = valores?.[nombre] ?? base;
      if (typeof base === 'boolean') input.checked = valor === true;
      else if (desdeBorrador && typeof valor === 'string') input.value = valor;
      else {
        input.value = typeof base === typeof valor ? valor : base;
        if (input.value === '' || !input.validity.valid) input.value = base;
      }
    }
    actualizar();
  }

  function mensajeCampo(input) {
    const etiqueta = input.labels[0]?.firstChild?.textContent?.trim() || 'el dato señalado';
    if (input.validity.valueMissing) return 'Completa «' + etiqueta + '».';
    if (input.name === 'corte' && (input.validity.rangeUnderflow || input.validity.rangeOverflow)) {
      return 'El último día trabajado debe estar dentro de 2026.';
    }
    if (input.validity.rangeUnderflow || input.validity.rangeOverflow) {
      return 'Revisa «' + etiqueta + '». El valor debe estar entre ' + input.min + ' y ' + input.max + '.';
    }
    return 'Revisa el valor de «' + etiqueta + '».';
  }

  function actualizar() {
    const causa = form.elements.causa.value;
    for (const [selector, oculto] of [['[data-baja]', causa === 'aguinaldo'], ['[data-indemnizacion]', causa !== 'injustificado']]) {
      for (const bloque of form.querySelectorAll(selector)) {
        bloque.hidden = oculto;
        for (const input of bloque.querySelectorAll('input,select')) input.disabled = oculto;
      }
    }
    datos = Object.fromEntries(Object.entries(ejemplo).map(([nombre, base]) => {
      const input = form.elements.namedItem(nombre);
      const valor = typeof base === 'boolean' ? input.checked : typeof base === 'number' ? input.valueAsNumber : input.value;
      return [nombre, input.disabled ? base : valor];
    }));
    if (campoError) {
      campoError.removeAttribute('aria-invalid');
      campoError.removeAttribute('aria-describedby');
    }
    campoError = [...form.elements].find(input => input.willValidate && !input.validity.valid);
    resultado = campoError ? null : calcularBaja(datos);
    if (botonGuardar) botonGuardar.disabled = imprimir.disabled = !resultado || !clave;
    let error = '';
    if (campoError) error = mensajeCampo(campoError);
    else if (!salarioIntegradoValido(datos)) {
      campoError = form.elements.integrado;
      error = 'El salario integrado debe ser igual o mayor al salario diario bruto. Usa 0 para estimarlo.';
    } else if (!resultado) {
      campoError = form.elements.corte;
      error = 'El último día trabajado debe ser igual o posterior a la fecha de ingreso.';
    }
    if (campoError) {
      campoError.setAttribute('aria-invalid', 'true');
      campoError.setAttribute('aria-describedby', alerta.id);
    }
    alerta.textContent = error;
    alerta.hidden = !error;
    resumenAccion.textContent = error ? 'Corregir dato' : 'Ver desglose';
    if (demo && Date.now() < vence) {
      if (resultado) ultimo = resultado.totales.bruto;
      const valores = Object.fromEntries(Object.keys(ejemplo).map(nombre => {
        const input = form.elements.namedItem(nombre);
        return [nombre, input.type === 'checkbox' ? input.checked : input.value];
      }));
      guardarBorrador({ vence, valores, total: ultimo });
    }
    for (const tipo of ['bruto', 'exento', 'gravado']) texto('[data-rh-' + tipo + ']', resultado ? mxn(resultado.totales[tipo]) : '—');
    $('[data-rh-tiempo]').hidden = !resultado;
    const lista = $('[data-rh-conceptos]');
    lista.replaceChildren();
    if (!resultado) {
      texto('[data-rh-antiguedad]', '');
      texto('[data-rh-bases]', '');
      return;
    }
    texto('[data-rh-ingreso]', fecha(datos.ingreso));
    texto('[data-rh-corte]', fecha(datos.corte));
    texto('[data-rh-antiguedad]', numero.format(resultado.anios + resultado.fraccion) + ' años de antigüedad · ' +
      resultado.diasAguinaldo + ' días computables para aguinaldo');
    const bases = ['UMA diaria ' + dinero.format(resultado.uma)];
    if (causa !== 'aguinaldo') bases.unshift(numero.format(resultado.vacacionesProporcionales) + ' días de vacaciones proporcionales');
    if (causa === 'injustificado') bases.push('Salario integrado ' + dinero.format(resultado.integrado));
    texto('[data-rh-bases]', bases.join(' · '));
    for (const fila of resultado.filas) {
      const item = nodo('li');
      const titulos = nodo('div', null, 'rh-fila-titulo');
      titulos.append(nodo('strong', fila.nombre), nodo('strong', mxn(fila.bruto)));
      item.append(titulos, nodo('small', fila.detalle), nodo('small', 'Exento ' + mxn(fila.exento) + ' · Gravado ' + mxn(fila.gravado)));
      lista.append(item);
    }
  }

  function enfocar(destino) {
    destino.focus({ preventScroll: true });
    destino.scrollIntoView({ block: 'start' });
  }

  escuchar(resumenAccion, 'click', () => {
    if (campoError) {
      const opciones = campoError.closest('details');
      if (opciones) opciones.open = true;
    }
    enfocar(campoError || $('.rh-desglose'));
  });
  escuchar($('[data-rh-editar]'), 'click', () => enfocar(form));
  escuchar(form, 'submit', event => event.preventDefault());
  escuchar(form, 'input', event => {
    if (event.target.name === 'causa' && event.target.value !== 'injustificado') form.elements.veinteDias.checked = false;
    if (!demo) texto('[data-rh-mensaje]', '');
    actualizar();
  });
  escuchar($('[data-rh-ejemplo]'), 'click', () => {
    cargar(ejemplo);
    if (!demo) texto('[data-rh-mensaje]', 'Ejemplo restaurado.');
  });
  if (botonGuardar) escuchar(botonGuardar, 'click', async () => {
    if (casoIlegible) {
      texto('[data-rh-mensaje]', 'El caso anterior no se pudo leer. Conservamos la copia original.');
      return;
    }
    const nuevo = JSON.stringify(datos);
    let mensaje;
    try {
      mensaje = await conGuardadoLocal(clave, () => {
        if (ctrl.signal.aborted) return;
        if (localStorage.getItem(clave) !== guardadoEnNavegador) {
          return 'Otra pestaña guardó un caso más reciente. Tus cambios siguen aquí. Abre el aula en otra pestaña para ver el caso guardado.';
        }
        localStorage.setItem(clave, nuevo);
        guardadoEnNavegador = nuevo;
        return nuevo === JSON.stringify(datos) ? 'Caso guardado en este navegador.' :
          'Caso guardado. Los cambios más recientes siguen pendientes.';
      });
    } catch {
      mensaje = 'No se pudo guardar en este navegador.';
    }
    if (!ctrl.signal.aborted && mensaje) texto('[data-rh-mensaje]', mensaje);
  });
  if (imprimir) escuchar(imprimir, 'click', () => {
    document.querySelector('.rh-impresion')?.remove();
    const reporte = nodo('article', null, 'mt-impresion rh-impresion');
    reporte.append(nodo('h1', 'Hoja de práctica · Finiquito, Liquidación y Aguinaldo'),
      nodo('p', causas[datos.causa] + ' · ' + fecha(datos.ingreso) + ' a ' + fecha(datos.corte)),
      nodo('p', 'Salario diario bruto: ' + dinero.format(datos.salario) + ' MXN'),
      nodo('p', 'Total bruto: ' + mxn(resultado.totales.bruto) + ' MXN'), nodo('p', alcance));
    const tabla = nodo('table');
    const cabecera = tabla.createTHead().insertRow();
    for (const titulo of ['Concepto', 'Importe bruto', 'Exento', 'Gravado']) cabecera.append(nodo('th', titulo));
    const cuerpo = tabla.createTBody();
    for (const fila of [...resultado.filas, { nombre: 'Total', ...resultado.totales }]) {
      const renglon = cuerpo.insertRow();
      for (const valor of [fila.nombre, mxn(fila.bruto), mxn(fila.exento), mxn(fila.gravado)]) renglon.append(nodo('td', valor));
    }
    reporte.append(tabla, nodo('p', 'Material didáctico de ICADEM'));
    document.body.append(reporte);
    window.addEventListener('afterprint', () => reporte.remove(), { once: true });
    window.print();
  });
  cargar(borrador?.valores ?? (clave ? casoAnterior : ejemplo), Boolean(borrador));
  let intervalo;
  if (demo) {
    guardar(claveDemo, vence);
    raiz.dataset.demoVence = String(vence);
    const reloj = $('.mt-reloj');
    reloj.hidden = false;
    const tick = () => {
      const segundos = Math.max(0, Math.ceil((vence - Date.now()) / 1000));
      if (segundos > 0) {
        reloj.textContent = 'Demo · ' + Math.floor(segundos / 60) + ':' + String(segundos % 60).padStart(2, '0');
        return;
      }
      clearInterval(intervalo);
      reloj.hidden = true;
      raiz.setAttribute('data-demo-expirada', '');
      $('.mt-contenido').hidden = true;
      if (ultimo !== null) {
        texto('[data-rh-final]', mxn(ultimo));
        $('[data-rh-ultimo]').hidden = false;
      }
      $('.mt-expirada').hidden = false;
      $('.mt-expirada h3').focus();
    };
    intervalo = setInterval(tick, 250);
    tick();
  }
  return () => { ctrl.abort(); clearInterval(intervalo); raiz.remove(); };
}
