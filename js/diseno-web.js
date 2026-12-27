/* Botón del pie de página para consultas sobre diseño web */
(function () {
  var boton = document.querySelector('.diseno-web');
  if (!boton) return;
  boton.hidden = false;

  /* La dirección se arma recién al hacer clic, para no dejarla a la vista de los robots de spam */
  boton.addEventListener('click', function () {
    var partes = ['formfunction', 'starter346', 'passmail', 'net'];
    location.href = 'mailto:' + partes[0] + '.' + partes[1] + '\u0040' + partes[2] + '.' + partes[3] +
      '?subject=' + encodeURIComponent('Consulta sobre diseño web');
  });

  /* El portal se abre al pasar el cursor o al llegar con el teclado */
  function abrir() { boton.classList.add('abierto'); }
  function cerrar() { boton.classList.remove('abierto'); }
  boton.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') abrir(); });
  boton.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') cerrar(); });
  boton.addEventListener('focus', function () { if (boton.matches(':focus-visible')) abrir(); });
  boton.addEventListener('blur', cerrar);

  /* En pantallas táctiles no hay cursor: se abre un momento, una sola vez, al aparecer en pantalla */
  if (!('IntersectionObserver' in window) || !window.matchMedia('(hover: none)').matches) return;
  var vigia = new IntersectionObserver(function (e) {
    if (!e[0].isIntersecting) return;
    vigia.disconnect();
    setTimeout(abrir, 500);
    setTimeout(cerrar, 5500);
  }, { threshold: 1 });
  vigia.observe(boton);
})();
