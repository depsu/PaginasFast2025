(() => {
  const form = document.getElementById('contact-form');
  const submit = form?.querySelector('button[type="submit"]');
  const status = form?.querySelector('[role="status"]');
  if (!submit || !status || !window.fetch || !window.AbortController) return;

  const label = submit.querySelector('.btn-text');
  const loader = submit.querySelector('.btn-loader, .loader');
  const limits = { name: 120, email: 254, phone: 50, service: 180, message: 4000 };
  for (const [key, limit] of Object.entries(limits)) {
    const field = form.elements.namedItem(key);
    if (field && 'maxLength' in field) field.maxLength = limit;
  }

  function readFields() {
    const payload = {};
    for (const key of ['name', 'email', 'phone', 'service', 'projectType', 'budget', 'message']) {
      const field = form.elements.namedItem(key);
      if (!field) continue;
      const selection = field.selectedOptions?.[0];
      payload[key] = (selection && selection.value ? selection.textContent : field.value).trim();
    }
    payload.sourcePage = location.pathname === '/contacto' ? 'contacto' : location.pathname;
    return JSON.stringify(payload);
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
    if (location.pathname !== '/contacto') return;
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'formulario_enviado_ok', origen: 'contacto' });
    } catch {
      // La medición es independiente del envío.
    }
  }

  function report(text) {
    status.textContent = text;
    status.hidden = !text;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const name = form.elements.namedItem('name');
    if (!name.value.trim()) {
      report('Escribe tu nombre para enviar la consulta.');
      name.focus();
      return;
    }

    const body = readFields();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    report('Enviando tu consulta…');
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
    }

    if (!accepted) {
      report('No pudimos confirmar el envío. Dejamos tus datos aquí para que puedas revisarlos.');
      return;
    }

    markContact();
    if (readFields() !== body) {
      report('Enviamos tu consulta. Los cambios que hiciste después siguen aquí sin enviar.');
      return;
    }
    form.reset();
    report('');
    window.alert('Gracias. Tu consulta se envió.');
    form.dispatchEvent(new Event('consulta-enviada'));
  });

  report('');
  setBusy(false);
})();
