export interface LeadContactFields {
  name: string;
  email: string;
  phone: string;
  city: string;
}

export type LeadFieldErrors = Partial<Record<keyof LeadContactFields, string>>;

/** Permite solo letras y espacios en Nombre Completo (sin números). */
export function sanitizeNameInput(raw: string): string {
  return raw
    .replace(/[0-9]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 80);
}

/** Elimina espacios accidentales en Correo Electrónico. */
export function sanitizeEmailInput(raw: string): string {
  return raw.replace(/\s+/g, '').slice(0, 120);
}

/** Permite únicamente dígitos (máximo 10) en Teléfono / WhatsApp. */
export function sanitizePhoneInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 10);
}

/** Permite solo letras, espacios, puntos y comas en Ciudad (sin números). */
export function sanitizeCityInput(raw: string): string {
  return raw
    .replace(/[0-9]/g, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 80);
}

/** Valida estrictamente los 4 datos obligatorios de contacto (Nombre, Correo, Teléfono 10 dígitos, Ciudad). */
export function validateLeadContact(fields: LeadContactFields): {
  valid: boolean;
  errors: LeadFieldErrors;
  cleaned: LeadContactFields;
} {
  const cleanName = fields.name.trim();
  const cleanEmail = fields.email.trim().toLowerCase();
  const cleanPhone = fields.phone.replace(/\D/g, '');
  const cleanCity = fields.city.trim();

  const errors: LeadFieldErrors = {};

  if (cleanName.length < 3 || /\d/.test(cleanName)) {
    errors.name = 'Ingresa tu nombre completo (solo letras).';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }

  if (cleanPhone.length !== 10 || /^(\d)\1{9}$/.test(cleanPhone)) {
    errors.phone = 'Ingresa un teléfono válido de 10 dígitos.';
  }

  if (cleanCity.length < 2 || /\d/.test(cleanCity)) {
    errors.city = 'Ingresa tu ciudad (solo letras).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      city: cleanCity
    }
  };
}

export function isLeadContactComplete(fields: LeadContactFields): boolean {
  return validateLeadContact(fields).valid;
}
