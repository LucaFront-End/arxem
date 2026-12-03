/**
 * Servicio centralizado de envío de formularios y notificaciones web vía FormSubmit.co
 * - Plantilla 100% en blanco (_template: 'basic')
 * - Etiquetas y cuerpo 100% en español
 * - Destinatario oficial: ventas@arxem.mx
 */

export const ARXEM_FORMSUBMIT_EMAIL = 'ventas@arxem.mx';

function formatMexicoDateTime(isoDate?: string): string {
  try {
    const dt = isoDate ? new Date(isoDate) : new Date();
    return dt.toLocaleString('es-MX', {
      timeZone: 'America/Mexico_City',
      dateStyle: 'long',
      timeStyle: 'short'
    });
  } catch {
    return new Date().toISOString();
  }
}

export interface FormSubmitEmailParams {
  seccion: string;
  asuntoCorreo?: string;
  correoRespuesta?: string;
  campos: Record<string, string | number | undefined | null>;
}

/**
 * Envía los datos de cualquier formulario del sitio web a ventas@arxem.mx
 * mediante FormSubmit.co en español y con plantilla completamente en blanco.
 */
export async function sendFormSubmitEmail({
  seccion = 'Formulario Sitio Web',
  asuntoCorreo = '',
  correoRespuesta = '',
  campos = {}
}: FormSubmitEmailParams): Promise<{ ok: boolean }> {
  const cleanFields: Record<string, string> = {};

  cleanFields['Formulario'] = seccion;

  for (const [labelEs, rawVal] of Object.entries(campos)) {
    if (rawVal === undefined || rawVal === null) continue;
    const strVal = String(rawVal).trim();
    if (!strVal) continue;
    cleanFields[labelEs] = strVal;
  }

  if (!cleanFields['Página']) {
    if (typeof window !== 'undefined' && window.location?.href) {
      cleanFields['Página'] = window.location.href;
    }
  }

  cleanFields['Fecha y Hora (México)'] = formatMexicoDateTime();

  const subjectLine =
    asuntoCorreo ||
    `ARXEM Sitio Web — ${seccion}${
      cleanFields['Nombre Completo'] ? ` (${cleanFields['Nombre Completo']})` : ''
    }`;

  const basePayload: Record<string, string> = {
    _subject: subjectLine,
    _template: 'basic', // Plantilla completamente en blanco en FormSubmit.co
    _captcha: 'false',
    ...cleanFields
  };

  const cleanReplyTo = String(correoRespuesta || '').trim();
  if (cleanReplyTo && cleanReplyTo.includes('@')) {
    basePayload._replyto = cleanReplyTo;
  }

  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(ARXEM_FORMSUBMIT_EMAIL)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(basePayload)
      }
    );
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}
