/* Envía el formulario y lleva a la página de agradecimiento del sitio.
   Si algo falla, el formulario se envía de la forma habitual del navegador. */
(function () {
  var form = document.querySelector('.contact-form');
  if (!form || !window.fetch || !window.FormData) return;
  var boton = form.querySelector('input[type="submit"]');
  var aviso = form.querySelector('.form-aviso');
  var texto = boton.value;
  var enviando = false;

  function listo() { enviando = false; boton.value = texto; boton.disabled = false; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (enviando) return;
    if (navigator.onLine === false) {
      aviso.textContent = 'No hay conexión a internet. Su mensaje sigue aquí: inténtelo de nuevo en un momento.';
      return;
    }
    enviando = true;
    aviso.textContent = '';
    boton.value = boton.getAttribute('data-wait');
    boton.disabled = true;
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        location.href = '/contacto/gracias/';
      })
      .catch(function () { listo(); HTMLFormElement.prototype.submit.call(form); });
  });

  window.addEventListener('pageshow', listo);
})();
