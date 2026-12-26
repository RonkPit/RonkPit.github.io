/* Libro de Reclamaciones: valida, envía y muestra la Hoja de Reclamación.
   El número, la fecha y la hora los asigna el servidor (Google Apps Script). */
(function () {
  var SERVICIO = 'https://script.google.com/macros/s/AKfycby4ephAmiGEp6I8bd_h_pTOhXVNczWvSkjVECvC3D8wEoDBtCk-mcjQQlU4SNFiAmgbXg/exec';
  var MAX_ARCHIVOS = 5, MAX_BYTES = 10 * 1024 * 1024;
  var EXTENSIONES = /\.(pdf|jpe?g|png|webp|heic|heif|docx?)$/i;

  var form = document.getElementById('lr-form');
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var boton = $('lr-enviar'), aviso = $('lr-aviso'), archivos = $('lr-archivos');
  var enviando = false, confirmado = false, idEnvio = '', huella = '';

  /* Fecha y hora de Lima mientras se llena el formulario */
  try {
    var formato = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
    var reloj = function () { $('lr-fecha').textContent = formato.format(new Date()) + ' (hora de Lima)'; };
    reloj(); setInterval(reloj, 10000);
  } catch (e) { /* queda el texto de la página */ }

  function mostrarRepresentante() { $('lr-bloque-representante').hidden = !form.menor.checked; }
  form.menor.addEventListener('change', mostrarRepresentante);

  /* ---- Avisos junto a cada campo ---- */
  var OBLIGATORIOS = {
    nombre: 'Escriba su nombre completo.',
    numeroDocumento: 'Escriba el número de su documento.',
    correo: 'Escriba su correo electrónico. Ahí recibirá la copia de su hoja y la respuesta.',
    detalle: 'Escriba el detalle de su reclamo o queja.'
  };
  function marcar(nombre, texto) {
    var campo = form.elements[nombre], error = $('lr-error-' + nombre);
    error.textContent = texto || '';
    if (texto) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
  }
  function revisar(nombre) {
    var v = form.elements[nombre].value.trim(), texto = v ? '' : OBLIGATORIOS[nombre];
    if (nombre === 'correo' && v && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(v)) texto = 'Revise el correo electrónico. Ejemplo: nombre@correo.com';
    marcar(nombre, texto);
    return !texto;
  }
  function revisarArchivos() {
    var lista = [].slice.call(archivos.files || []), total = 0, texto = '';
    lista.forEach(function (f) {
      total += f.size;
      if (!EXTENSIONES.test(f.name)) texto = 'No se puede adjuntar «' + f.name + '». Use PDF, JPG, PNG, WEBP, HEIC, DOC o DOCX.';
    });
    if (lista.length > MAX_ARCHIVOS) texto = 'Puede adjuntar hasta ' + MAX_ARCHIVOS + ' archivos.';
    else if (total > MAX_BYTES) texto = 'Los archivos pesan más de 10 MB en total. Adjunte menos archivos o más livianos.';
    marcar('archivos', texto);
    $('lr-lista').textContent = lista.length ? 'Seleccionados: ' + lista.map(function (f) { return f.name; }).join(', ') : '';
    $('lr-quitar').hidden = !lista.length;
    return !texto;
  }
  Object.keys(OBLIGATORIOS).forEach(function (n) {
    form.elements[n].addEventListener('input', function () { if (this.getAttribute('aria-invalid')) revisar(n); });
  });
  archivos.addEventListener('change', revisarArchivos);
  $('lr-quitar').addEventListener('click', function () { archivos.value = ''; revisarArchivos(); archivos.focus(); });

  /* ---- Envío ---- */
  function nuevoId() {
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return [].map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function leerArchivo(f) {
    return new Promise(function (bien, mal) {
      var r = new FileReader();
      r.onload = function () { bien({ nombre: f.name, datos: String(r.result).split(',')[1] || '' }); };
      r.onerror = mal;
      r.readAsDataURL(f);
    });
  }
  function valor(n) { var c = form.elements[n]; return c && c.value ? c.value.trim() : ''; }
  function listo(texto) {
    enviando = false; boton.disabled = false;
    boton.textContent = confirmado ? 'Confirmar y enviar' : 'Enviar';
    aviso.textContent = texto || '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (enviando) return;
    var malos = Object.keys(OBLIGATORIOS).filter(function (n) { return !revisar(n); });
    if (!revisarArchivos()) malos.push('archivos');
    if (malos.length) {
      aviso.textContent = 'Su hoja aún no se ha enviado. Revise los campos marcados.';
      form.elements[malos[0]].focus();
      return;
    }
    enviando = true; boton.disabled = true; boton.textContent = 'Enviando…'; aviso.textContent = '';

    Promise.all([].map.call(archivos.files || [], leerArchivo)).then(function (adjuntos) {
      var d = {
        nombre: valor('nombre'), tipoDocumento: valor('tipoDocumento'), numeroDocumento: valor('numeroDocumento'),
        correo: valor('correo'), domicilio: valor('domicilio'), telefono: valor('telefono'),
        menor: form.menor.checked, representante: valor('representante'), bien: valor('bien'), monto: valor('monto'),
        descripcion: valor('descripcion'), tipo: valor('tipo'), detalle: valor('detalle'), pedido: valor('pedido'),
        archivos: adjuntos
      };
      /* Si el mismo contenido se envía de nuevo (por ejemplo, tras un corte), lleva el mismo
         identificador y el servidor no lo registra dos veces. */
      var actual = JSON.stringify(d);
      if (actual !== huella) { huella = actual; idEnvio = nuevoId(); }
      d.id = idEnvio; d.trampa = valor('codigo_interno'); d.confirmado = confirmado;
      d.prueba = (/prueba-[a-z0-9]+/.exec(location.hash) || [''])[0];
      return fetch(SERVICIO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(d) });
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok) return confirmar(r);
      if (r.error === 'confirmar') {
        confirmado = true;
        return listo('Falta un paso: pulse «Confirmar y enviar» para registrar su hoja.');
      }
      if (r.error === 'faltan') {
        r.faltan.forEach(function (n) { marcar(n, OBLIGATORIOS[n]); });
        form.elements[r.faltan[0]].focus();
        return listo('Su hoja aún no se ha enviado. Revise los campos marcados.');
      }
      if (r.error === 'archivos') return listo('No se pudieron recibir los archivos. Adjunte hasta 5 archivos y 10 MB en total.');
      throw new Error(r.error);
    }).catch(function () {
      listo('No pudimos confirmar el registro. Sus datos siguen aquí: pulse «Enviar» de nuevo en un momento. ' +
        'Si el problema continúa, escriba a ingmanuelcardenasaspajo@yahoo.com o solicite el libro físico en nuestra oficina.');
    });
  });

  /* ---- Confirmación ---- */
  function confirmar(r) {
    enviando = false;
    $('lr-numero-final').textContent = r.numero;
    $('lr-resumen').textContent = 'La registramos el ' + r.fecha + ' a las ' + r.hora + ' (hora de Lima). Le responderemos por escrito a más tardar el ' + r.vence + '.';
    $('lr-correo-estado').textContent = r.correoEnviado
      ? 'Enviamos una copia completa a ' + valor('correo') + '. Si no la encuentra, revise la carpeta de correo no deseado.'
      : 'La copia a ' + valor('correo') + ' aún no ha salido. Lo intentaremos de nuevo automáticamente. Mientras tanto, guarde o imprima esta hoja.';
    $('lr-archivos-estado').textContent = r.archivosGuardados ? '' :
      'No pudimos guardar sus archivos adjuntos. Envíelos a ingmanuelcardenasaspajo@yahoo.com e indique el número de su hoja.';
    $('lr-hoja').innerHTML = r.hoja;   /* el servidor ya convierte en texto todo lo escrito por el usuario */
    $('lr-paso-formulario').hidden = true;
    $('lr-paso-confirmacion').hidden = false;
    document.title = 'Hoja de Reclamación ' + r.numero;
    window.scrollTo(0, 0);
    $('lr-titulo-final').focus();
  }
  $('lr-imprimir').addEventListener('click', function () { window.print(); });
})();
