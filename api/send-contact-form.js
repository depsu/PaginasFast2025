import { Resend } from 'resend';

const limits = {
  name: 120,
  email: 254,
  phone: 50,
  service: 180,
  projectType: 180,
  budget: 180,
  message: 4000,
  sourcePage: 180
};

function readInquiry(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {};
  for (const [key, limit] of Object.entries(limits)) {
    const value = Object.hasOwn(body, key) ? body[key] : '';
    if (typeof value !== 'string' || value.length > limit) return null;
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return null;
    if (key !== 'message' && /[\r\n\u2028\u2029]/.test(value)) return null;
    fields[key] = value.trim().replace(/\r\n?/g, '\n');
  }
  if (!fields.name || !/^[^\s@]+@[^\s@]+$/.test(fields.email)) return null;
  return fields;
}

function inquiryText(fields) {
  const lines = [`Nombre: ${fields.name}`, `Correo: ${fields.email}`];
  if (fields.phone) lines.push(`Teléfono: ${fields.phone}`);
  if (fields.service) lines.push(`Servicio: ${fields.service}`);
  if (fields.projectType) lines.push(`Proyecto: ${fields.projectType}`);
  if (fields.budget) lines.push(`Presupuesto: ${fields.budget}`);
  if (fields.sourcePage) lines.push(`Página: ${fields.sourcePage}`);
  if (fields.message) lines.push('', 'Consulta', fields.message);
  return lines.join('\n');
}

export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ ok: false });

  const contentType = request.headers?.['content-type']?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') return response.status(415).json({ ok: false });

  const fields = readInquiry(request.body);
  if (!fields) return response.status(400).json({ ok: false });

  const recipientList = (process.env.OWNER_EMAILS || '').split(',').map(item => item.trim()).filter(Boolean);
  if (!process.env.RESEND_API_KEY?.trim() || !recipientList.length) {
    return response.status(503).json({ ok: false });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from: 'Formulario Web <onboarding@resend.dev>',
      to: recipientList,
      subject: 'Nueva consulta en PaginasFast',
      text: inquiryText(fields),
    });
    // El servicio puede rechazar el envío sin lanzar una excepción.
    if (error || typeof data?.id !== 'string' || !data.id.trim()) {
      return response.status(502).json({ ok: false });
    }
    return response.status(200).json({ ok: true, message: 'Consulta enviada.' });
  } catch {
    return response.status(502).json({ ok: false });
  }
}
