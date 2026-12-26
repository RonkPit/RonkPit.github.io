/* Botón del pie de página para quien quiera un sitio web parecido */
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

  /* Un destello, una sola vez, cuando el botón aparece en pantalla */
  if (!('IntersectionObserver' in window)) return;
  var vigia = new IntersectionObserver(function (e) {
    if (!e[0].isIntersecting) return;
    boton.classList.add('visto');
    vigia.disconnect();
  }, { threshold: 1 });
  vigia.observe(boton);
})();
