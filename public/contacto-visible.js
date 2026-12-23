(() => {
  const form = document.getElementById('contact-form');
  const link = document.querySelector('a.fab-wa');
  if (!form || !link || form.closest('#contact-modal')) return;

  // Se conserva el enlace original, incluido el destino y la medición.
  const slotHeight = 92;
  const slot = document.createElement('div');
  slot.style.cssText = 'display:flex;justify-content:center;align-items:center';
  slot.style.height = slotHeight + 'px';
  const home = document.createComment('Posición del botón flotante');
  link.before(home);
  let pending = false;

  function arrange() {
    pending = false;
    const box = form.getBoundingClientRect();
    // El botón mide 60 px y está a 24 px del borde. Se reserva espacio para el halo.
    const narrow = box.right > document.documentElement.clientWidth - 105;
    const inline = narrow && box.top < innerHeight && box.bottom > -slotHeight;
    if (narrow && !slot.isConnected) form.after(slot);
    const focused = document.activeElement === link;
    if (inline && !slot.contains(link)) {
      slot.append(link);
      link.style.position = 'relative';
      link.style.inset = 'auto';
      link.style.zIndex = '0';
    } else if (!inline && slot.contains(link)) {
      home.after(link);
      link.style.removeProperty('position');
      link.style.removeProperty('inset');
      link.style.removeProperty('z-index');
    }
    if (!narrow) slot.remove();
    if (focused && document.activeElement !== link) link.focus({ preventScroll: true });
  }

  function refresh() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(arrange);
  }

  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(form);
  arrange();
})();
