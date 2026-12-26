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

  /* Puntos que salen del borde y van despacio hacia el centro */
  var puntos = boton.querySelector('.diseno-web-puntos'), CANTIDAD = 14;
  for (var i = 0; i < CANTIDAD; i++) {
    var punto = document.createElement('i');
    punto.style.animationDelay = -5 * ((i * 5) % CANTIDAD) / CANTIDAD + 's';
    puntos.appendChild(punto);
  }
  function abrir() {
    var ancho = boton.offsetWidth / 2 + 12, alto = boton.offsetHeight / 2 + 12;
    [].forEach.call(puntos.children, function (p, i) {
      var angulo = (i + .5) / CANTIDAD * 2 * Math.PI;
      p.style.setProperty('--x', Math.round(Math.cos(angulo) * ancho) + 'px');
      p.style.setProperty('--y', Math.round(Math.sin(angulo) * alto) + 'px');
    });
    boton.classList.add('abierto');
  }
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
