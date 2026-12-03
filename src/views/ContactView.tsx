import React, { useState } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  ArrowUpRight
} from 'lucide-react';
import { saveQuoteToCMS, openWhatsAppWithQuote } from '../data/taxonomyData';
import { syncArxemLeadAndQuote } from '../lib/wixVisitorSession';
import {
  sanitizeNameInput,
  sanitizeEmailInput,
  sanitizePhoneInput,
  sanitizeCityInput,
  validateLeadContact
} from '../lib/leadValidation';

export const ContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [topic, setTopic] = useState('Cotización de Vidrio Emplomado / Blindaje');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { valid, errors, cleaned } = validateLeadContact({
      name,
      email,
      phone,
      city
    });
    if (!valid || !message.trim()) {
      setFormError(
        errors.name ||
          errors.email ||
          errors.phone ||
          errors.city ||
          'Describe brevemente tu requerimiento para continuar.'
      );
      return;
    }

    setFormError('');
    const record = saveQuoteToCMS({
      type: 'COTIZACION_PRODUCTO',
      clientName: cleaned.name,
      clientEmail: cleaned.email,
      clientCompany: company.trim() || 'Particular / Clínica',
      clientPhone: cleaned.phone,
      clientCity: cleaned.city,
      summary: `Contacto Directo (${topic}): ${message.slice(0, 80)}`,
      specs: {
        tema: topic,
        mensaje: message.trim()
      },
      estimatedTotalMXN: 0,
      status: 'ENVIADO_WHATSAPP'
    });

    void syncArxemLeadAndQuote(record.id, {
      action: 'create',
      folio: record.id,
      quoteType: 'COTIZACION_PRODUCTO',
      clientName: cleaned.name,
      clientEmail: cleaned.email,
      clientCompany: company.trim() || 'Particular / Clínica',
      clientPhone: cleaned.phone,
      clientCity: cleaned.city,
      summary: `Contacto Directo (${topic}): ${message.slice(0, 120)}`,
      status: 'ENVIADO_WHATSAPP',
      estimatedTotalMXN: 0,
      specs: {
        tema: topic,
        mensaje: message.trim()
      }
    });

    setSubmitted(true);

    const waText = [
      `Hola *ARXEM®*, solicito atención desde su sitio web:`,
      ``,
      `• *Nombre:* ${cleaned.name}`,
      `• *Correo:* ${cleaned.email}`,
      `• *Empresa / Clínica:* ${company.trim() || 'N/A'}`,
      `• *Ciudad:* ${cleaned.city}`,
      `• *Teléfono:* ${cleaned.phone}`,
      `• *Motivo:* ${topic}`,
      `• *Mensaje:* ${message.trim()}`
    ].join('\n');

    openWhatsAppWithQuote(waText);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] pb-24">
      <section className="bg-white border-b border-[#0D1117]/10 pt-12 pb-16 bg-clinical-grid">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-[#0052FF] font-bold mb-2">
            CONTACTO DIRECTO // SIN CONMUTADORES
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0D1117] mb-3">
            Atención personalizada para tu clínica u obra hospitalaria.
          </h1>
          <p className="text-sm sm:text-base text-[#0D1117]/70 max-w-2xl">
            Comunícate directamente con nuestros especialistas en blindaje radiológico y equipamiento médico. Respondemos cotizaciones el mismo día.
          </p>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Cards */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl sm:rounded-3xl bg-[#0D1117] text-white p-6 sm:p-8 space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
                  CANALES OFICIALES ARXEM®
                </div>
                <h2 className="font-display text-2xl font-bold mt-1">
                  Distribuidora ARXEM México
                </h2>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3.5">
                  <Phone className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-mono text-xs text-white/50">TELÉFONO Y WHATSAPP DIRECTO</div>
                    <a
                      href="tel:+525513135860"
                      className="font-mono font-bold text-base hover:text-[#60A5FA] transition-colors"
                    >
                      55 1313 5860
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-mono text-xs text-white/50">CORREO ELECTRÓNICO</div>
                    <a
                      href="mailto:ventas@arxem.mx"
                      className="font-mono hover:text-[#60A5FA] transition-colors"
                    >
                      ventas@arxem.mx
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <MapPin className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-mono text-xs text-white/50">CENTRO LOGÍSTICO Y OPERACIONES</div>
                    <div>Tecámac, Estado de México (Envíos asegurados a toda la República)</div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Clock className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-mono text-xs text-white/50">HORARIO DE ATENCIÓN</div>
                    <div>Lunes a Viernes: 9:00 am – 6:00 pm</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Contact & Quote Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl sm:rounded-[32px] bg-white border border-[#0D1117]/12 p-6 sm:p-10 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#0D1117]/10 pb-4">
                <div>
                  <span className="text-xs font-mono uppercase text-[#0052FF] font-bold">
                    SOLICITUD TÉCNICA O COMERCIAL
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-[#0D1117]">
                    Envíanos tu requerimiento
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(sanitizeNameInput(e.target.value))}
                  placeholder="Nombre completo *"
                  className="px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))}
                  placeholder="Correo electrónico *"
                  className="px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                  placeholder="Teléfono / WhatsApp (10 dígitos) *"
                  className="px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
                />
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(sanitizeCityInput(e.target.value))}
                  placeholder="Ciudad y Estado *"
                  className="px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
                />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Clínica, Hospital, Laboratorio o Constructora (opcional)"
                  className="sm:col-span-2 px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
                />
              </div>

              <div>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm font-semibold"
                >
                  <option value="Cotización de Vidrio Emplomado / Blindaje">
                    Cotización de Vidrio Emplomado / Blindaje
                  </option>
                  <option value="Compra de Mandiles y Protección Radiológica">
                    Compra de Mandiles y Protección Radiológica
                  </option>
                  <option value="Consumibles (Películas Fuji, Chasis, Reveladores)">
                    Consumibles (Películas Fuji, Chasis, Reveladores)
                  </option>
                  <option value="Equipamiento Médico (Densitómetro, Colposcopio, Oxígeno)">
                    Equipamiento Médico (Densitómetro, Colposcopio, Oxígeno)
                  </option>
                  <option value="Precios Especiales para Distribuidor / Constructora">
                    Precios Especiales para Distribuidor / Constructora
                  </option>
                </select>
              </div>

              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe los productos, medidas de vidrio emplomado o cantidad de láminas de plomo que necesitas..."
                className="w-full px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 text-sm"
              />

              {formError && (
                <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 text-xs font-medium">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-4 px-6 rounded-2xl bg-[#0D1117] hover:bg-[#0052FF] text-white font-display font-bold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 shadow-lg"
              >
                <Send className="w-4 h-4" />
                <span>Enviar Solicitud por WhatsApp</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              {submitted && (
                <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-950 text-xs font-mono">
                  <span>✓ Solicitud lista. Se abrió WhatsApp para brindarte atención inmediata.</span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

