(() => {
  const form = document.getElementById('contact-form');
  const submit = form?.querySelector('button[type="submit"]');
  const status = form?.querySelector('[role="status"]');
  if (!submit || !status || !window.fetch || !window.AbortController) return;

  const label = submit.querySelector('.btn-text');
  const loader = submit.querySelector('.btn-loader, .loader');
  const sourcePage = location.pathname === '/contacto' ? 'contacto' : location.pathname;
  const limits = { name: 120, email: 254, phone: 50, service: 180, message: 4000 };
  for (const [key, limit] of Object.entries(limits)) {
    const field = form.elements.namedItem(key);
    if (field && 'maxLength' in field) field.maxLength = limit;
  }

  // Van en línea porque los blogs usan una hoja ya compilada. Se leen igual sobre fondo oscuro y sobre blanco.
  const box = 'box-sizing:border-box;margin:12px 0;padding:12px 16px;border-radius:12px;font-weight:600;line-height:1.5;';
  const tones = {
    neutral: box + 'background:#e2e8f0;color:#0f172a;border:1px solid #94a3b8',
    success: box + 'background:#dcfce7;color:#14532d;border:1px solid #16a34a',
    failure: box + 'background:#fef3c7;color:#713f12;border:1px solid #d97706'
  };
  const thanks = 'Gracias. Tu consulta se envió. Te respondemos por WhatsApp o correo.';
  status.tabIndex = -1;

  // Salida de respaldo si el envío falla. Se abre solo si la persona la toca.
  // El margen de desplazamiento la deja lejos del borde, donde la tapan la barra de Safari o el botón flotante.
  const whatsapp = document.createElement('a');
  whatsapp.target = '_blank';
  whatsapp.rel = 'noopener';
  whatsapp.textContent = 'Enviar mi consulta por WhatsApp';
  whatsapp.style.cssText = 'display:block;box-sizing:border-box;min-height:48px;margin:12px 0;padding:12px 16px;' +
    'border-radius:12px;background:#15803d;color:#fff;font-weight:600;line-height:24px;text-align:center;text-decoration:none;scroll-margin-bottom:96px';

  function readFields() {
    const fields = {};
    for (const key of ['name', 'email', 'phone', 'service', 'projectType', 'budget', 'message']) {
      const field = form.elements.namedItem(key);
      if (!field) continue;
      const selection = field.selectedOptions?.[0];
      fields[key] = (selection && selection.value ? selection.textContent : field.value).trim();
    }
    return fields;
  }

  function readPayload() {
    return JSON.stringify({ ...readFields(), sourcePage });
  }

  // Lleva lo que el formulario tiene en ese momento, un dato por línea, y al final la consulta.
  function updateWhatsapp() {
    const fields = readFields();
    const titles = {
      name: 'Nombre', email: 'Correo', phone: 'Teléfono', service: 'Servicio', projectType: 'Proyecto', budget: 'Presupuesto'
    };
    const lines = Object.keys(titles).filter(key => fields[key]).map(key => `${titles[key]}: ${fields[key]}`);
    if (fields.message) lines.push('', fields.message);
    // El corte puede dejar medio emoji y con eso encodeURIComponent lanza un error.
    const full = lines.join('\n');
    const text = full.slice(0, 1500).replace(/[\uD800-\uDFFF]/gu, '') + (full.length > 1500 ? '… (sigue)' : '');
    whatsapp.href = 'https://wa.me/56930153632?text=' + encodeURIComponent(text);
  }

  function setBusy(busy) {
    submit.disabled = busy;
    form.setAttribute('aria-busy', String(busy));
    submit.setAttribute('aria-busy', String(busy));
    if (label && loader) {
      label.classList.toggle('hidden', busy);
      loader.classList.toggle('hidden', !busy);
    }
  }

  function markContact() {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'formulario_enviado_ok', origen: sourcePage });
    } catch {
      // La medición es independiente del envío.
    }
  }

  function report(text, tone = 'neutral') {
    status.textContent = text;
    status.style.cssText = tones[tone];
    status.hidden = !text;
  }

  form.addEventListener('input', () => {
    if (status.textContent === thanks) {
      report('');
      whatsapp.remove();
    }
    if (whatsapp.isConnected) updateWhatsapp();
  });

  // Si el resultado llega entre los dos toques de alguien apurado, el segundo cae en lo que recién apareció y no cuenta.
  let settledAt = -Infinity;
  const isSecondTap = event => event.timeStamp - settledAt < 500;
  whatsapp.addEventListener('click', event => {
    if (isSecondTap(event)) event.preventDefault();
    // El autocompletado del navegador no siempre avisa sus cambios, por eso también se arma al tocarlo.
    else updateWhatsapp();
  });
  submit.addEventListener('click', event => {
    // Ya no queda nada que enviar. El navegador saltaría al primer campo vacío y dejaría el aviso fuera de la pantalla.
    if (status.textContent === thanks && isSecondTap(event)) event.preventDefault();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const name = form.elements.namedItem('name');
    if (!name.value.trim()) {
      report('Escribe tu nombre para enviar la consulta.');
      name.focus();
      return;
    }

    const body = readPayload();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    // Lo que había se esconde sin soltar su espacio. Si el botón se corriera, un segundo toque caería en otra cosa.
    const height = status.offsetHeight;
    whatsapp.style.visibility = 'hidden';
    report('Enviando tu consulta…');
    status.style.minHeight = height + 'px';
    let accepted = false;
    try {
      const response = await fetch('/api/send-contact-form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: controller.signal,
        redirect: 'error'
      });
      accepted = response.ok && (await response.json())?.ok === true;
    } catch {
      // Si no hay respuesta, dejamos los campos tal como están y evitamos reenvíos automáticos.
    } finally {
      clearTimeout(timer);
      setBusy(false);
      settledAt = performance.now();
    }

    if (!accepted) {
      // El correo pudo haber salido igual, por eso el texto no asegura que falló.
      report('No pudimos confirmar el envío. Tus datos siguen aquí.', 'failure');
      updateWhatsapp();
      whatsapp.style.visibility = 'visible';
      status.after(whatsapp);
      // En los blogs el formulario vive en una ventana que se pudo cerrar mientras enviaba.
      form.dispatchEvent(new Event('consulta-fallida'));
      whatsapp.scrollIntoView({ block: 'nearest' });
      return;
    }

    markContact();
    if (readPayload() !== body) {
      // La persona sigue escribiendo, así que no le movemos el foco.
      whatsapp.remove();
      report('Enviamos tu consulta. Los cambios que hiciste después siguen aquí sin enviar.', 'success');
      return;
    }
    form.reset();
    report(thanks, 'success');
    status.focus();
    form.dispatchEvent(new Event('consulta-enviada'));
  });

  report('');
  setBusy(false);
})();
