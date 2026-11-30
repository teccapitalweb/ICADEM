(function () {
  const tabs = [['resumen', 'Resumen'], ['inscripciones', 'Inscripciones'], ['visitas', 'Visitas'],
    ['video', 'Video'], ['pagos', 'Pagos'], ['precios', 'Precios'], ['certificados', 'Certificados']];
  const courses = [
    { slug: 'administra-tu-tienda-de-abarrotes', nombre: 'Administra tu tienda de abarrotes' },
    { slug: 'auxiliar-de-recursos-humanos', nombre: 'Auxiliar de Recursos Humanos' },
    { slug: 'practico-de-auxiliar-contable', nombre: 'Curso práctico de Auxiliar Contable' },
  ];
  const fields = ['checkouts', 'pagos', 'pendientes', 'noCompletados', 'ingreso'];
  const groups = ['totales', 'tiempos', 'identificados', 'dispositivos'];
  const paymentStates = { pagado: 'Confirmado', pendiente: 'Pendiente', expirado: 'Vencido', fallido: 'Fallido', reembolsado: 'Reembolsado' };
  const certificateStates = { pendiente: 'Pendiente', en_proceso: 'En proceso', emitido: 'Enviado', rechazado: 'Requiere corrección' };
  const labels = { telefono: 'Teléfono', computadora: 'Computadora', tableta: 'Tableta', desconocido: 'Sin dato' };
  const colors = ['#1c56cf', '#527edb', '#087c70', '#8c9bb3'];
  const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 2 });
  const datetime = new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'medium', timeStyle: 'short' });
  const day = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short' });
  const integer = new Intl.NumberFormat('es-MX');
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const count = value => integer.format(Number(value) || 0);
  const amount = cents => currency.format((Number(cents) || 0) / 100);
  const when = value => value && Number.isFinite(Date.parse(value)) ? datetime.format(new Date(value)) : '—';
  const source = value => value === 'directo' ? 'Página directa' : value || 'Sin dato';
  const duration = value => {
    const seconds = Math.max(0, Math.floor(value || 0));
    return seconds < 60 ? seconds + ' s' : Math.floor(seconds / 60) + ' min ' + seconds % 60 + ' s';
  };
  const metric = (title, value, note = '') => '<article class="ci-card ci-metric"><h3>' + safe(title) +
    '</h3><strong>' + safe(value) + '</strong>' + (note ? '<small>' + safe(note) + '</small>' : '') + '</article>';
  const event = (data, key, title) => {
    const known = data.identificados[key] || 0;
    return metric(title, count(data.totales[key]), count(known) + ' identificadas · ' +
      count(Math.max(0, (data.totales[key] || 0) - known)) + ' anónimas · ' + duration(data.tiempos[key]));
  };

  function addCounts(target, values = {}) {
    for (const [key, value] of Object.entries(values)) {
      target[key] = (target[key] || 0) + (Number(value) || 0);
    }
  }

  function combineReports(reports) {
    const combined = {
      ...Object.fromEntries(fields.map(key => [key, 0])),
      ...Object.fromEntries(groups.map(key => [key, Object.create(null)])),
      dias: Object.create(null), inscripciones: [], movimientos: [], origenes: [], truncado: false,
    };
    const origins = new Set();
    for (const { course, data } of reports) {
      addCounts(combined, Object.fromEntries(fields.map(key => [key, data[key]])));
      for (const key of groups) addCounts(combined[key], data[key]);
      for (const [date, counts] of Object.entries(data.dias || {})) {
        if (Number.isFinite(Date.parse(date + 'T00:00:00Z'))) {
          addCounts(combined.dias[date] ||= Object.create(null), counts);
        }
      }
      for (const row of data.inscripciones || []) combined.inscripciones.push({ ...row, curso: course.nombre });
      for (const row of data.movimientos || data.inscripciones || []) combined.movimientos.push({ ...row, curso: course.nombre });
      for (const origin of data.origenes || []) if (origin) origins.add(origin);
      combined.truncado ||= Boolean(data.truncado);
    }
    combined.inscripciones.sort((left, right) => (right.fecha || '').localeCompare(left.fecha || ''));
    combined.movimientos.sort((left, right) => (right.fecha || '').localeCompare(left.fecha || ''));
    combined.origenes = [...origins].sort();
    return combined;
  }

  function devices(data) {
    const keys = Object.keys(labels);
    const values = keys.map(key => Number(data.dispositivos[key]) || 0);
    const total = values.reduce((sum, value) => sum + value, 0);
    let end = 0;
    const arcs = values.map((value, index) => {
      const start = end;
      end += total ? value / total * 100 : 0;
      return colors[index] + ' ' + start + '% ' + end + '%';
    });
    return '<section class="ci-card"><h3>Visitas por dispositivo</h3><div class="ci-device">' +
      '<div class="ci-ring" style="--ci-ring:' + (total ? 'conic-gradient(' + arcs.join(',') + ')' : 'var(--border)') +
      '" aria-hidden="true"><div><b>' + count(total) + '</b><small>visitas</small></div></div>' +
      '<ul>' + keys.map((key, i) => '<li><span class="ci-dot" style="background:' + colors[i] +
        '"></span><span>' + labels[key] + '</span><b>' + count(values[i]) + '</b><small>' +
        (total ? (values[i] / total * 100).toFixed(1) : '0') + '%</small></li>').join('') + '</ul></div></section>';
  }

  function breakdown(data, columns) {
    const rows = Object.entries(data.dias).sort(([first], [second]) => second.localeCompare(first));
    return '<details class="ci-card ci-breakdown"' + (rows.length ? ' open' : '') +
      '><summary>Ver desglose por día</summary><p>Horario de Ciudad de México.</p>' +
      (rows.length ? '<div class="ci-table"><table><thead><tr><th>Día</th>' +
        columns.map(([, label]) => '<th>' + safe(label) + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map(([date, values]) => '<tr><th scope="row">' + safe(day.format(new Date(date + 'T00:00:00Z'))) +
          '</th>' + columns.map(([key]) => '<td>' + count(values[key]) + '</td>').join('') + '</tr>').join('') +
        '</tbody></table></div>' : '<p>Sin actividad registrada en este periodo.</p>') + '</details>';
  }

  function enrollmentRows(rows, empty = 'Sin inscripciones para mostrar.') {
    if (!rows.length) return '<tr><td colspan="7">' + safe(empty) + '</td></tr>';
    return rows.slice(0, 250).map(row => '<tr><td>' + safe(when(row.fecha)) + '</td><td><b>' +
      safe(row.nombre || 'Sin nombre') + '</b><small>' + safe(row.email || '—') + '</small></td><td>' +
      safe(row.telefono || '—') + '</td><td>' + safe(row.curso) + '</td><td>' + safe(source(row.origen)) + '<small>' +
      safe(labels[row.dispositivo] || 'Sin dato') + '</small></td><td>' + safe(amount(row.monto)) +
      '</td><td><span class="ci-badge' + (row.estado === 'pagado' ? ' ci-paid' : '') + '">' +
      safe(paymentStates[row.estado] || 'Sin dato') + '</span></td></tr>').join('');
  }

  const historyTable = label => '<div class="ci-table ci-history" tabindex="0" aria-label="' + safe(label) +
    '"><table><thead><tr><th>Fecha y hora</th><th>Alumno</th><th>Teléfono</th><th>Curso</th><th>Origen</th>' +
    '<th>Importe</th><th>Estado</th></tr></thead><tbody></tbody></table></div>';

  function downloadRows(rows) {
    const csvCell = value => {
      const text = String(value ?? '');
      return '"' + (/^\s*[=+\-@]/.test(text) ? "'" + text : text).replace(/"/g, '""') + '"';
    };
    const headings = ['Fecha', 'Alumno', 'Correo', 'WhatsApp', 'Curso', 'Origen', 'Monto MXN', 'Estado'];
    const records = rows.map(row => [when(row.fecha), row.nombre, row.email, row.telefono, row.curso,
      source(row.origen), (row.monto / 100).toFixed(2), row.estado]);
    const value = [headings, ...records].map(record => record.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + value], { type: 'text/csv;charset=utf-8;' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'inscripciones-cursos-individuales.csv' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderEnrollments(body, data, refresh) {
    body.innerHTML = '<div class="ci-metrics">' + metric('Compras confirmadas', count(data.pagos)) +
      metric('Cobrado en el periodo', amount(data.ingreso)) + metric('Reembolsos totales', count(data.inscripciones.filter(row => row.estado === 'reembolsado').length)) +
      '</div><section class="ci-card"><h3>Historial de inscripciones</h3><div class="ci-search">' +
      '<label>Buscar<input type="search" placeholder="Nombre, correo o teléfono"></label>' +
      '<div class="ci-actions"><button class="ci-button ci-secondary" type="button" data-ci-export>Descargar CSV</button>' +
      '<button class="ci-button ci-secondary" type="button" data-ci-reload>Actualizar</button></div></div>' +
      '<p class="ci-results" aria-live="polite"></p>' + historyTable('Historial de inscripciones') + '</section>';
    const search = body.querySelector('input');
    const rows = body.querySelector('tbody');
    const result = body.querySelector('.ci-results');
    const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = () => {
      const query = normalize(search.value.trim());
      return data.inscripciones.filter(row => normalize([row.nombre, row.email, row.telefono].join(' ')).includes(query));
    };
    const render = () => {
      const filtered = visible();
      rows.innerHTML = enrollmentRows(filtered);
      result.textContent = count(filtered.length) + ' resultados' + (filtered.length > 250 ? ' · Primeros 250 en pantalla' : '');
    };
    search.addEventListener('input', render);
    body.querySelector('[data-ci-export]').addEventListener('click', () => downloadRows(visible()));
    body.querySelector('[data-ci-reload]').addEventListener('click', refresh);
    render();
  }

  function renderPayments(body, data, refresh) {
    body.innerHTML = '<div class="ci-metrics">' + metric('Sesiones de Stripe creadas', count(data.checkouts),
      count(data.pendientes) + ' pendientes · ' + count(data.noCompletados) + ' vencidas o fallidas') +
      event(data, 'checkout', 'Visitas con formulario de pago abierto') +
      metric('Pagos confirmados', count(data.pagos), 'Ingresos · ' + amount(data.ingreso)) +
      '</div><section class="ci-card"><h3>Movimientos de pago</h3><div class="ci-search">' +
      '<label>Estado<select><option value="">Todos los estados</option>' +
      Object.entries(paymentStates).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('') +
      '</select></label><button class="ci-button ci-secondary" type="button" data-ci-payments-refresh>Actualizar</button></div>' +
      '<p class="ci-results" aria-live="polite"></p>' + historyTable('Movimientos de pago') + '</section>' +
      breakdown(data, [['checkout', 'Formularios abiertos'], ['pagos', 'Pagos confirmados']]);
    const status = body.querySelector('select');
    const results = body.querySelector('.ci-results');
    const rows = body.querySelector('tbody');
    function render() {
      const visible = status.value ? data.movimientos.filter(row => row.estado === status.value) : data.movimientos;
      rows.innerHTML = enrollmentRows(visible, 'Sin movimientos de pago para mostrar.');
      results.textContent = count(visible.length) + ' resultados' + (visible.length > 250 ? ' · Primeros 250 en pantalla' : '');
    }
    status.addEventListener('change', render);
    body.querySelector('[data-ci-payments-refresh]').addEventListener('click', refresh);
    render();
  }

  function renderPrices(body, entries, request, refresh) {
    body.innerHTML = '<section class="ci-card"><div class="ci-card-heading"><div><h3>Precios de los cursos</h3>' +
      '<p>El precio de lanzamiento es el importe público que Stripe cobra en las compras nuevas. Puedes guardar un importe desde $10 MXN.</p></div>' +
      '<button class="ci-button ci-secondary" type="button" data-ci-prices-refresh>Actualizar</button></div>' +
      '<div class="ci-price-list">' + entries.map(({ course, data }) => {
        if (!data) return '<article class="ci-price"><h4>' + safe(course.nombre) +
          '</h4><p class="ci-error">No se pudieron cargar los precios de este curso.</p></article>';
        return '<form class="ci-price" data-ci-price-course="' + safe(course.slug) + '">' +
          '<div class="ci-price-title"><h4>' + safe(course.nombre) + '</h4><small data-ci-current>' +
          'Importe público ' + safe(amount(data.precioLanzamiento * 100)) + ' MXN</small></div>' +
          '<label>Precio normal (MXN)<input name="precioNormal" type="number" min="10" max="100000" step="1" required value="' +
          safe(data.precioNormal) + '"></label>' +
          '<label>Precio de lanzamiento (MXN)<input name="precioLanzamiento" type="number" min="10" max="100000" step="1" required value="' +
          safe(data.precioLanzamiento) + '"></label>' +
          '<button class="ci-button" type="submit">Guardar precios</button>' +
          (Object.hasOwn(data, 'mostrarPrecioVideo')
            ? '<fieldset class="ci-offer"><legend>Presentación de la oferta</legend>' +
              '<p>La página muestra «Precio de referencia» durante unos segundos y el importe real bajo «Hoy pagas» junto al botón de inscripción. Después destaca ese importe como «Oferta vigente». Stripe siempre cobra el precio de lanzamiento.</p>' +
              '<label class="ci-switch"><input type="checkbox" name="mostrarPrecioVideo" role="switch"' +
              (data.mostrarPrecioVideo ? ' checked' : '') + '>Activar transición de la oferta</label>' +
              '<label>Precio de referencia (MXN)<input name="precioVideo" type="number" min="10" max="100000" step="1" value="' +
              safe(data.precioVideo) + '"></label></fieldset>' : '') + '<p class="ci-results" role="status"></p></form>';
      }).join('') + '</div></section>';
    body.querySelector('[data-ci-prices-refresh]').addEventListener('click', refresh);
    const bySlug = new Map(entries.map(entry => [entry.course.slug, entry]));
    const inputs = ['precioNormal', 'precioLanzamiento'];
    for (const form of body.querySelectorAll('form[data-ci-price-course]')) {
      const { course, data } = bySlug.get(form.dataset.ciPriceCourse);
      const offerSwitch = form.elements.mostrarPrecioVideo;
      const referencePrice = form.elements.precioVideo;
      const snapshot = prices => ({
        ...Object.fromEntries(inputs.map(key => [key, Number(prices[key])])),
        ...(offerSwitch ? { mostrarPrecioVideo: prices.mostrarPrecioVideo === true, precioVideo: prices.precioVideo ?? null } : {}),
      });
      let original = snapshot(data);
      if (offerSwitch) {
        const updateRequired = () => { referencePrice.required = offerSwitch.checked; };
        offerSwitch.addEventListener('change', updateRequired);
        updateRequired();
      }
      const controls = [...form.querySelectorAll('input, button')];
      const status = form.querySelector('[role="status"]');
      const current = form.querySelector('[data-ci-current]');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const submission = Object.fromEntries(inputs.map(key => [key, form.elements[key].valueAsNumber]));
        if (offerSwitch) {
          submission.mostrarPrecioVideo = offerSwitch.checked;
          submission.precioVideo = referencePrice.value ? referencePrice.valueAsNumber : null;
        }
        if (submission.precioLanzamiento > submission.precioNormal) {
          status.classList.add('ci-error');
          status.textContent = 'El precio de lanzamiento debe ser menor o igual al precio normal.';
          form.elements.precioLanzamiento.focus();
          return;
        }
        if (submission.mostrarPrecioVideo && submission.precioVideo <= submission.precioLanzamiento) {
          status.classList.add('ci-error');
          status.textContent = 'El precio de referencia debe ser mayor que el precio de lanzamiento.';
          referencePrice.focus();
          return;
        }
        controls.forEach(control => { control.disabled = true; });
        status.classList.remove('ci-error');
        status.textContent = 'Guardando…';
        try {
          const saved = await request('/' + encodeURIComponent(course.slug) + '/precio', {
            method: 'PUT', body: JSON.stringify({ ...submission, anteriores: original }),
          });
          original = snapshot(saved);
          for (const key of inputs) form.elements[key].value = original[key];
          if (offerSwitch) {
            offerSwitch.checked = original.mostrarPrecioVideo;
            referencePrice.value = original.precioVideo ?? '';
            referencePrice.required = offerSwitch.checked;
          }
          current.textContent = 'Importe público ' + amount(original.precioLanzamiento * 100) + ' MXN';
          status.textContent = 'Precios actualizados.';
        } catch (error) {
          status.classList.add('ci-error');
          status.textContent = error.message;
        } finally {
          controls.forEach(control => { control.disabled = false; });
        }
      });
    }
  }

  function renderCertificates(body, entries, request, refresh) {
    body.innerHTML = '<section class="ci-card ci-card-heading"><div><h3>Solicitudes de certificados</h3>' +
      '<p>Revisa los datos del alumno. Marca el certificado como enviado después de entregarlo por correo.</p></div>' +
      '<button class="ci-button ci-secondary" type="button" data-ci-cert-refresh>Actualizar</button></section>';
    body.querySelector('[data-ci-cert-refresh]').addEventListener('click', refresh);
    for (const { course, data } of entries) {
      const section = document.createElement('section');
      section.className = 'ci-card';
      section.innerHTML = '<h3>' + safe(course.nombre) + '</h3><div class="ci-cert-list"></div>' +
        '<p class="ci-results" role="status"></p>' +
        '<button class="ci-button ci-secondary ci-cert-more" type="button" hidden>Ver más solicitudes</button>';
      body.append(section);
      const list = section.querySelector('.ci-cert-list');
      const more = section.querySelector('.ci-cert-more');
      const message = section.querySelector('[role="status"]');
      if (!data) {
        message.classList.add('ci-error');
        message.textContent = 'No se pudieron cargar las solicitudes de este curso.';
        continue;
      }
      const route = '/' + encodeURIComponent(course.slug) + '/certificados';
      const seen = new Set();
      let cursor = data.siguiente;
      function appendRequests(rows) {
        for (const row of rows) {
          if (seen.has(row.id)) continue;
          seen.add(row.id);
          const item = document.createElement('details');
          item.className = 'ci-cert-request';
          item.innerHTML = '<summary><span><b>' + safe(row.nombreCompleto) + '</b>' +
            '<small>' + safe(row.email) + ' · ' + safe(when(row.fechaSolicitud)) + '</small></span>' +
            '<span class="ci-badge" data-ci-cert-status>' + safe(certificateStates[row.estado] || row.estado) + '</span></summary>' +
            '<div class="ci-cert-detail"><dl>' +
            [['WhatsApp', row.whatsapp], ['Estado y ciudad', [row.estadoRep, row.ciudad].filter(Boolean).join(' · ')],
              ['Ocupación', row.ocupacion], ['Comentarios', row.comentarios]]
              .map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + safe(value || '—') + '</dd></div>').join('') +
            '</dl><form class="ci-cert-form"><label>Estado de la solicitud<select name="estado">' +
            Object.entries(certificateStates).map(([key, label]) => '<option value="' + key + '">' + label + '</option>').join('') +
            '</select></label><label>Folio (opcional)<input name="folio" maxlength="100" value="' + safe(row.folio) + '"></label>' +
            '<label>Enlace al certificado (opcional)<input name="url" type="url" maxlength="2048" value="' + safe(row.url) + '"></label>' +
            '<button class="ci-button" type="submit">Guardar estado</button><p class="ci-results" role="status"></p></form></div>';
          list.append(item);
          const form = item.querySelector('form');
          const status = form.querySelector('[role="status"]');
          const badge = item.querySelector('[data-ci-cert-status]');
          const control = form.querySelector('button');
          let updatedAt = row.actualizadoEn;
          form.elements.estado.value = row.estado;
          form.addEventListener('submit', async e => {
            e.preventDefault();
            const submission = Object.fromEntries(new FormData(form));
            control.disabled = true;
            status.classList.remove('ci-error');
            status.textContent = 'Guardando…';
            try {
              const { solicitud } = await request(route + '/' + encodeURIComponent(row.id), {
                method: 'PUT', body: JSON.stringify({ ...submission, actualizadoEn: updatedAt }),
              });
              updatedAt = solicitud.actualizadoEn;
              form.elements.folio.value = solicitud.folio;
              form.elements.url.value = solicitud.url;
              badge.textContent = certificateStates[solicitud.estado] || solicitud.estado;
              status.textContent = 'Estado actualizado.';
            } catch (error) {
              status.classList.add('ci-error');
              status.textContent = error.message;
            } finally {
              control.disabled = false;
            }
          });
        }
      }
      appendRequests(data.solicitudes);
      if (!seen.size) message.textContent = 'Aún no hay solicitudes.';
      more.hidden = !cursor;
      more.addEventListener('click', async () => {
        more.disabled = true;
        message.classList.remove('ci-error');
        message.textContent = '';
        try {
          const page = await request(route + '?despues=' + encodeURIComponent(cursor));
          appendRequests(page.solicitudes);
          cursor = page.siguiente;
          more.hidden = !cursor;
        } catch (error) {
          message.classList.add('ci-error');
          message.textContent = error.message;
        } finally {
          more.disabled = false;
        }
      });
    }
  }

  function courseOverview(reports) {
    return '<section class="ci-card"><h3>Actividad por curso</h3><div class="ci-course-list">' +
      reports.map(({ course, data }) => '<article class="ci-course"><h4>' + safe(course.nombre) +
        '</h4><dl><div><dt>Visitas</dt><dd>' + count(data.totales?.visita) + '</dd></div>' +
        '<div><dt>Compras</dt><dd>' + count(data.pagos) + '</dd></div>' +
        '<div><dt>Ingresos</dt><dd>' + safe(amount(data.ingreso)) + '</dd></div></dl></article>').join('') +
      '</div></section>';
  }

  function mount(root, { getToken, api }) {
    root.innerHTML = '<section class="ci-admin" aria-labelledby="ci-title"><header><p>Administración</p>' +
      '<h1 id="ci-title">Cursos individuales</h1><span>Actividad, inscripciones, precios y certificados de cada curso.</span></header>' +
      '<div class="ci-tabs" aria-label="Vistas de cursos individuales">' + tabs.map(([key, title]) =>
        '<button type="button" data-ci-tab="' + key + '" aria-pressed="' + (key === 'resumen') + '">' + title + '</button>').join('') + '</div>' +
      '<form class="ci-card ci-filters"><label>Curso<select name="curso"><option value="">Todos los cursos</option>' +
      courses.map(({ slug, nombre }) => '<option value="' + safe(slug) + '">' + safe(nombre) + '</option>').join('') + '</select></label>' +
      '<label>Origen<select name="origen"><option value="">Todos los orígenes</option></select></label>' +
      '<label>Periodo<select name="dias"><option value="7">Últimos 7 días</option><option selected value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option></select></label>' +
      '<button type="submit" class="ci-button ci-secondary">Aplicar</button></form><div class="ci-body" aria-live="polite"></div></section>';
    const view = root.querySelector('.ci-admin');
    const filter = view.querySelector('form');
    const body = view.querySelector('.ci-body');
    const buttons = [...view.querySelectorAll('[data-ci-tab]')];
    const initialParams = new URLSearchParams(location.hash.split('?')[1]);
    const requestedTab = initialParams.get('tab');
    let selected = tabs.some(([key]) => key === requestedTab) ? requestedTab : 'resumen';
    let filters = new URLSearchParams({ curso: '', origen: '', dias: '30' });
    const initialCourse = initialParams.get('curso');
    const initialOrigin = initialParams.get('origen') || '';
    const initialDays = initialParams.get('dias');
    if (courses.some(course => course.slug === initialCourse)) filters.set('curso', initialCourse);
    if (/^[a-z0-9][a-z0-9_.-]{0,49}$/.test(initialOrigin)) {
      filters.set('origen', initialOrigin);
      filter.elements.origen.add(new Option(source(initialOrigin), initialOrigin));
    }
    if (['7', '30', '90'].includes(initialDays)) filters.set('dias', initialDays);
    for (const [key, value] of filters) filter.elements[key].value = value;
    let generation = 0;
    const reports = new Map();
    const request = async (suffix = '', options = {}) => {
      const token = await getToken();
      const response = await fetch(api + '/admin/cursos-individuales' + suffix, {
        cache: 'no-store', ...options, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'No pudimos cargar Cursos individuales.');
      return data;
    };

    function syncLocation() {
      const section = location.hash.split('?')[0];
      if (section !== '#cursos-individuales') return;
      const params = new URLSearchParams();
      for (const [key, value] of filters) if (value) params.set(key, value);
      params.set('tab', selected);
      history.replaceState(history.state, '', section + '?' + params);
    }

    function updateTabs() {
      buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.ciTab === selected));
      filter.hidden = ['precios', 'certificados'].includes(selected);
    }

    async function readReport(course, params, force) {
      const key = '/' + encodeURIComponent(course.slug) + '?' + params;
      const cached = reports.get(key);
      if (!force && cached?.expires > Date.now()) return cached.data;
      const data = await request(key);
      reports.set(key, { data, expires: Date.now() + 30000 });
      return data;
    }

    async function refresh(force = false) {
      const current = ++generation;
      body.setAttribute('aria-busy', 'true');
      body.innerHTML = '<p class="ci-loading" role="status">Cargando…</p>';
      const refreshNow = () => refresh(true);
      try {
        if (selected === 'precios') {
          const results = await Promise.allSettled(courses.map(course => request('/' + encodeURIComponent(course.slug) + '/precios')));
          if (generation === current && root.contains(view)) {
            renderPrices(body, results.map((result, index) => ({ course: courses[index], data: result.value })), request, refreshNow);
          }
          return;
        }
        if (selected === 'certificados') {
          const results = await Promise.allSettled(courses.map(course => request('/' + course.slug + '/certificados')));
          if (generation === current && root.contains(view)) {
            renderCertificates(body, results.map((result, index) => ({ course: courses[index], data: result.value })), request, refreshNow);
          }
          return;
        }
        const courseSlug = filters.get('curso');
        const matching = courseSlug ? courses.filter(course => course.slug === courseSlug) : courses;
        const params = new URLSearchParams({ dias: filters.get('dias') });
        if (filters.get('origen')) params.set('origen', filters.get('origen'));
        const results = await Promise.allSettled(matching.map(course => readReport(course, params, force)));
        if (generation !== current || !root.contains(view)) return;
        const loaded = [];
        const missing = [];
        results.forEach((result, index) => {
          const course = matching[index];
          if (result.status === 'fulfilled') loaded.push({ course, data: result.value });
          else missing.push(course.nombre);
        });
        if (!loaded.length) throw results[0]?.reason || new Error('No pudimos cargar la actividad de los cursos.');
        const data = combineReports(loaded);
        const origins = filter.elements.origen;
        const activeOrigin = params.get('origen');
        origins.replaceChildren(new Option('Todos los orígenes', ''));
        for (const key of new Set([...data.origenes, activeOrigin].filter(Boolean))) origins.add(new Option(source(key), key));
        origins.value = activeOrigin || '';
        render(data, loaded, refreshNow);
        if (missing.length) {
          const warning = document.createElement('div');
          warning.className = 'ci-card ci-report-note';
          warning.innerHTML = '<p role="status"></p><button class="ci-button ci-secondary" type="button">Reintentar</button>';
          warning.querySelector('p').textContent = 'Reporte parcial. No se cargó la actividad de ' + missing.join(', ') + '.';
          warning.querySelector('button').addEventListener('click', refreshNow);
          body.prepend(warning);
        }
        if (data.truncado) body.insertAdjacentHTML('beforeend',
          '<p class="ci-report-note">Se muestran los registros más recientes. Selecciona un periodo más corto para ver el detalle completo.</p>');
      } catch (error) {
        if (generation !== current || !root.contains(view)) return;
        body.innerHTML = '<section class="ci-card"><p></p><button class="ci-button ci-secondary" type="button">Reintentar</button></section>';
        body.querySelector('p').textContent = error.message || 'No pudimos cargar Cursos individuales.';
        body.querySelector('button').addEventListener('click', refreshNow);
      } finally {
        if (generation === current && root.contains(view)) body.removeAttribute('aria-busy');
      }
    }
    function render(data, loaded, refreshNow) {
      if (selected === 'inscripciones') return renderEnrollments(body, data, refreshNow);
      if (selected === 'pagos') return renderPayments(body, data, refreshNow);
      let cards;
      let detail;
      if (selected === 'visitas') {
        cards = event(data, 'visita', 'Visitas a la página') + event(data, 'oferta', 'Aperturas de oferta') + event(data, 'yaPague', 'Aperturas de «Ya pagué»');
        detail = devices(data) + breakdown(data, [['visita', 'Visitas'], ['oferta', 'Oferta'], ['yaPague', 'Ya pagué']]);
      } else if (selected === 'video') {
        if (!data.totales.video) {
          body.innerHTML = '<section class="ci-card ci-empty"><h3>Sin reproducciones registradas</h3>' +
            '<p>La actividad de los videos promocionales aparecerá aquí cuando se registren reproducciones en este periodo.</p></section>';
          return;
        }
        cards = event(data, 'video', 'Visitas con reproducción del video') +
          metric('Tiempo de reproducción registrado', duration(data.tiempos.video)) +
          metric('Promedio por visita con video', duration(data.tiempos.video / data.totales.video));
        detail = breakdown(data, [['video', 'Visitas con reproducción']]);
      } else {
        cards = event(data, 'visita', 'Visitas a la página') + metric('Inscripciones confirmadas', count(data.pagos)) +
          metric('Ingresos del periodo', amount(data.ingreso));
        detail = courseOverview(loaded) + devices(data) +
          breakdown(data, [['visita', 'Visitas'], ['oferta', 'Oferta'], ['video', 'Video'], ['pagos', 'Pagos confirmados']]);
      }
      body.innerHTML = '<div class="ci-metrics">' + cards + '</div>' + detail;
    }
    filter.addEventListener('submit', e => {
      e.preventDefault();
      filters = new URLSearchParams(new FormData(filter));
      syncLocation();
      refresh(true);
    });
    buttons.forEach(button => button.addEventListener('click', () => {
      selected = button.dataset.ciTab;
      updateTabs();
      syncLocation();
      refresh();
    }));
    updateTabs();
    refresh();
  }
  window.ICADEMCursosIndividuales = { mount };
  window.dispatchEvent(new Event('icadem:cursos-individuales-ready'));
})();
