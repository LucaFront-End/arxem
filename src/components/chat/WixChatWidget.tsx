import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  saveQuoteToCMS,
  openWhatsAppWithQuote,
  buildArxemWhatsAppUrl
} from '../../data/taxonomyData';
import { syncArxemLeadAndQuote } from '../../lib/wixVisitorSession';
import { sendFormSubmitEmail } from '../../lib/formSubmitService';
import {
  sanitizeNameInput,
  sanitizeEmailInput,
  sanitizePhoneInput,
  sanitizeCityInput,
  validateLeadContact,
  type LeadFieldErrors
} from '../../lib/leadValidation';
import './WixChatWidget.css';

const SESSION_STORAGE_KEY = 'arxem_chat_session_v2';
const LEGACY_CONVO_KEY = 'arxem_chat_convo_id';
const LEGACY_CONTACT_KEY = 'arxem_chat_contact_id';
const CALC_LEAD_STORAGE_KEY = 'arxem_calc_lead_v1';

interface StoredChatSession {
  conversationId: string;
  contactId?: string;
  name: string;
  email: string;
  phone: string;
  city: string;
}

interface InboxMessage {
  id?: string;
  direction?: string;
  createdDate?: string;
  createdAt?: string;
  _createdDate?: string;
  text?: string;
  sender?: { role?: string };
  content?: {
    basic?: {
      text?: string;
      items?: Array<{ text?: string }>;
    };
  };
}

const QUICK_PROMPTS = [
  {
    text: '¿Tienen vidrios emplomados en entrega inmediata?',
    reply:
      '¡Hola! Quisiera consultar disponibilidad y medidas en stock de vidrios emplomados (0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm).'
  },
  {
    text: 'Cotizar rollo o lámina de plomo para obra',
    reply:
      '¡Hola! Necesito cotizar lámina o rollo de plomo electrolítico para blindaje radiológico.'
  },
  {
    text: 'Hablar con un ingeniero asesor',
    reply:
      '¡Hola! Me gustaría recibir asesoría personalizada de un especialista de ARXEM.'
  }
];

function readSavedChatSession(): StoredChatSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredChatSession>;
    if (
      parsed?.conversationId &&
      parsed?.name &&
      parsed?.email &&
      parsed?.phone &&
      parsed?.city
    ) {
      return {
        conversationId: parsed.conversationId,
        contactId: parsed.contactId || '',
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone,
        city: parsed.city
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function saveChatSessionToStorage(session: StoredChatSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_CONVO_KEY);
      window.localStorage.removeItem(LEGACY_CONTACT_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      window.localStorage.setItem(LEGACY_CONVO_KEY, session.conversationId);
      if (session.contactId) {
        window.localStorage.setItem(LEGACY_CONTACT_KEY, session.contactId);
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

export const WixChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [session, setSession] = useState<StoredChatSession | null>(() =>
    readSavedChatSession()
  );
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [status, setStatus] = useState<'connecting' | 'setup' | 'online'>(() =>
    readSavedChatSession() ? 'connecting' : 'setup'
  );
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const [initForm, setInitForm] = useState({
    name: '',
    email: '',
    phone: '',
    city: ''
  });
  const [fieldErrors, setFieldErrors] = useState<LeadFieldErrors>({});
  const [initError, setInitError] = useState('');
  const [, setWaTick] = useState(0);

  useEffect(() => {
    const onWaHook = () => setWaTick((n) => n + 1);
    window.addEventListener('arxem-wa-hook-updated', onWaHook);
    return () => window.removeEventListener('arxem-wa-hook-updated', onWaHook);
  }, []);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const firstMsgNotifiedRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('arxem:chat-toggle', { detail: { open: isOpen } })
    );
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      const timer = window.setTimeout(() => inputRef.current?.focus(), 250);
      return () => window.clearTimeout(timer);
    }
  }, [messages, isOpen, isTyping, status]);

  // Prefill user data if already entered in a calculator or popup during this session
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        clientName?: string;
        clientEmail?: string;
        clientPhone?: string;
        clientCity?: string;
      };
      setInitForm((prev) => ({
        name: prev.name || sanitizeNameInput(parsed.clientName || ''),
        email: prev.email || sanitizeEmailInput(parsed.clientEmail || ''),
        phone: prev.phone || sanitizePhoneInput(parsed.clientPhone || ''),
        city: prev.city || sanitizeCityInput(parsed.clientCity || '')
      }));
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const mergeServerMessages = (serverMsgs: InboxMessage[]) => {
    const sorted = [...serverMsgs].sort((a, b) => {
      const dA = new Date(
        a.createdDate || a.createdAt || a._createdDate || 0
      ).getTime();
      const dB = new Date(
        b.createdDate || b.createdAt || b._createdDate || 0
      ).getTime();
      return dA - dB;
    });

    setMessages((prev) => {
      const stillPending = prev.filter(
        (pm) =>
          pm.id?.startsWith('temp-') &&
          !sorted.some(
            (sm) =>
              isMessageFromVisitor(sm) &&
              getMessageText(sm).trim() === getMessageText(pm).trim()
          )
      );
      return [...sorted, ...stillPending];
    });
  };

  const fetchMessages = async (convoId: string) => {
    if (!convoId || convoId.startsWith('local:')) return;
    try {
      const res = await fetch(
        `/api/chat?action=list&conversationId=${encodeURIComponent(convoId)}`
      );
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = (await res.json()) as { messages?: InboxMessage[] };
          if (Array.isArray(data.messages)) {
            mergeServerMessages(data.messages);
          }
        }
      }
    } catch {
      // Ignore transient polling errors
    }
  };

  // Verify stored session on mount & clean up old conversation IDs lacking full lead data
  useEffect(() => {
    let cancelled = false;

    const verifyStoredSession = async () => {
      if (!session?.conversationId) {
        window.localStorage.removeItem(LEGACY_CONVO_KEY);
        window.localStorage.removeItem(LEGACY_CONTACT_KEY);
        if (!cancelled) setStatus('setup');
        return;
      }

      if (session.conversationId.startsWith('local:')) {
        if (!cancelled) setStatus('online');
        return;
      }

      try {
        const res = await fetch(
          `/api/chat?action=list&conversationId=${encodeURIComponent(
            session.conversationId
          )}`
        );
        if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const data = (await res.json()) as { messages?: InboxMessage[] };
            if (Array.isArray(data.messages)) {
              if (!cancelled) {
                mergeServerMessages(data.messages);
                setStatus('online');
              }
              return;
            }
          }
        }
        saveChatSessionToStorage(null);
        if (!cancelled) {
          setSession(null);
          setStatus('setup');
        }
      } catch {
        if (!cancelled) setStatus('online');
      }
    };

    void verifyStoredSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Poll every 4 seconds while chat window is open and online
  useEffect(() => {
    if (
      status !== 'online' ||
      !isOpen ||
      !session?.conversationId ||
      session.conversationId.startsWith('local:')
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      void fetchMessages(session.conversationId);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [status, isOpen, session?.conversationId]);

  const persistLeadToSession = (
    name: string,
    phone: string,
    email: string,
    city: string
  ) => {
    try {
      const prevRaw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      const prev = prevRaw
        ? (JSON.parse(prevRaw) as Record<string, string>)
        : {};
      window.sessionStorage.setItem(
        CALC_LEAD_STORAGE_KEY,
        JSON.stringify({
          ...prev,
          clientName: name,
          clientPhone: phone,
          clientEmail: email,
          clientCity: city
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleInitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const { valid, errors, cleaned } = validateLeadContact(initForm);
    setFieldErrors(errors);
    if (!valid) {
      setInitError(
        'Completa correctamente Nombre, Correo, Teléfono (10 dígitos) y Ciudad para iniciar el chat.'
      );
      return;
    }

    setLoading(true);
    setInitError('');
    persistLeadToSession(
      cleaned.name,
      cleaned.phone,
      cleaned.email,
      cleaned.city
    );

    const pagePath =
      typeof window !== 'undefined' ? window.location.pathname : '/';

    // 1. Dispatch blank Spanish email notification to ventas@arxem.mx via FormSubmit.co
    void sendFormSubmitEmail({
      seccion: 'Inicio de Chat en Vivo',
      correoRespuesta: cleaned.email,
      campos: {
        'Nombre Completo': cleaned.name,
        'Correo Electrónico': cleaned.email,
        'Teléfono / WhatsApp': cleaned.phone,
        Ciudad: cleaned.city,
        Estado: 'Cliente inició sesión de Chat en Vivo en el sitio web'
      }
    });

    // 2. Save in local CMS + Wix CRM Contacts & CMS (avoiding duplicate FormSubmit)
    const leadRecord = saveQuoteToCMS({
      type: 'COTIZACION_PRODUCTO',
      clientName: cleaned.name,
      clientEmail: cleaned.email,
      clientCompany: 'Chat en Línea ARXEM',
      clientPhone: cleaned.phone,
      clientCity: cleaned.city,
      summary: `Inicio de Chat Web (${cleaned.city})`,
      specs: {
        origen: 'chat-en-vivo',
        ciudad: cleaned.city
      },
      estimatedTotalMXN: 0,
      status: 'GUARDADO_EN_CMS'
    });

    void syncArxemLeadAndQuote(
      leadRecord.id,
      {
        action: 'create',
        folio: leadRecord.id,
        quoteType: 'COTIZACION_PRODUCTO',
        clientName: cleaned.name,
        clientEmail: cleaned.email,
        clientCompany: 'Chat en Línea ARXEM',
        clientPhone: cleaned.phone,
        clientCity: cleaned.city,
        summary: `Inicio de Chat Web (${cleaned.city})`,
        status: 'GUARDADO_EN_CMS',
        estimatedTotalMXN: 0,
        specs: {
          origen: 'chat-en-vivo',
          ciudad: cleaned.city
        }
      },
      { skipFormSubmit: true }
    );

    // 3. Initialize live Wix Inbox conversation and open the chat immediately
    let conversationId = `local:${Date.now()}`;
    let contactId = '';
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'init',
          name: cleaned.name,
          phone: cleaned.phone,
          email: cleaned.email,
          city: cleaned.city,
          page: pagePath
        })
      });

      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as {
          conversationId?: string;
          contactId?: string;
        };
        if (data.conversationId) {
          conversationId = data.conversationId;
          contactId = data.contactId || '';
        }
      }
    } catch {
      // Keep local fallback session ID; first message will auto-upgrade if connection recovers
    }

    const activeSession: StoredChatSession = {
      conversationId,
      contactId,
      name: cleaned.name,
      email: cleaned.email,
      phone: cleaned.phone,
      city: cleaned.city
    };
    saveChatSessionToStorage(activeSession);
    setSession(activeSession);
    firstMsgNotifiedRef.current = false;
    setStatus('online');
    await fetchMessages(conversationId);
    setLoading(false);
  };

  const sendMessageToServer = async (text: string) => {
    const cleanText = text.trim();
    if (!cleanText || !session) return;

    setIsSending(true);
    const tempMessage: InboxMessage = {
      id: `temp-${Date.now()}`,
      direction: 'PARTICIPANT_TO_BUSINESS',
      createdAt: new Date().toISOString(),
      content: {
        basic: {
          items: [{ text: cleanText }]
        }
      }
    };
    setMessages((prev) => [...prev, tempMessage]);
    setIsTyping(true);

    if (!firstMsgNotifiedRef.current || session.conversationId.startsWith('local:')) {
      firstMsgNotifiedRef.current = true;
      void sendFormSubmitEmail({
        seccion: 'Mensaje en Chat en Vivo',
        correoRespuesta: session.email,
        campos: {
          'Nombre Completo': session.name,
          'Correo Electrónico': session.email,
          'Teléfono / WhatsApp': session.phone,
          Ciudad: session.city,
          'Mensaje del Cliente': cleanText
        }
      });
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          conversationId: session.conversationId,
          contactId: session.contactId || '',
          text: cleanText,
          name: session.name,
          email: session.email,
          phone: session.phone,
          city: session.city
        })
      });

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          conversationId?: string;
          contactId?: string;
        };
        const resolvedConvoId = data.conversationId || session.conversationId;
        if (
          resolvedConvoId &&
          (resolvedConvoId !== session.conversationId ||
            (data.contactId && data.contactId !== session.contactId))
        ) {
          const upgraded: StoredChatSession = {
            ...session,
            conversationId: resolvedConvoId,
            contactId: data.contactId || session.contactId
          };
          setSession(upgraded);
          saveChatSessionToStorage(upgraded);
        }
        await fetchMessages(resolvedConvoId);
      }
    } catch {
      // Keep optimistic bubble visible
    } finally {
      setIsSending(false);
      window.setTimeout(() => setIsTyping(false), 1200);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending || !session) return;
    const messageText = inputText.trim();
    setInputText('');
    await sendMessageToServer(messageText);
  };

  const handleResetSession = () => {
    saveChatSessionToStorage(null);
    setSession(null);
    setMessages([]);
    setFieldErrors({});
    setInitError('');
    setStatus('setup');
  };

  const handleDirectWhatsApp = () => {
    openWhatsAppWithQuote(
      'Hola *ARXEM®*, necesito asesoría y cotización sobre blindaje y protección radiológica.'
    );
  };

  function getMessageText(msg: InboxMessage): string {
    return (
      msg.content?.basic?.items?.[0]?.text ||
      msg.content?.basic?.text ||
      msg.text ||
      ''
    );
  }

  function isMessageFromVisitor(msg: InboxMessage): boolean {
    const dir = msg.direction || '';
    return (
      dir === 'PARTICIPANT_TO_BUSINESS' ||
      dir === 'visitor' ||
      msg.sender?.role === 'visitor' ||
      Boolean(msg.id?.startsWith('temp-'))
    );
  }

  const customerFirstName =
    session?.name.trim().split(/\s+/)[0] || 'Cliente';

  return (
    <div className={`arxem-floating-dock${isOpen ? ' is-chat-open' : ''}`}>
      {/* Chat Window Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="arxem-wix-chat-window"
            initial={{ opacity: 0, y: 32, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 230 }}
          >
            {/* Header */}
            <div className="arxem-chat-header">
              <div className="arxem-header-info">
                <div className="arxem-avatar-group">
                  <div className="arxem-avatar">AX</div>
                  <span className="arxem-online-badge" />
                </div>
                <div className="arxem-info-text">
                  <h3>ARXEM® Ingeniería</h3>
                  <div className="arxem-status-indicator">
                    <span>Atención Directa</span>
                    <span>•</span>
                    <span>En línea</span>
                  </div>
                </div>
              </div>

              <div className="arxem-header-actions">
                <button
                  type="button"
                  onClick={handleDirectWhatsApp}
                  className="arxem-header-wa-pill"
                  title="Abrir WhatsApp directo"
                >
                  WhatsApp ↗
                </button>
                <button
                  type="button"
                  className="arxem-close-btn"
                  onClick={() => setIsOpen(false)}
                  aria-label="Cerrar chat"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20">
                    <path
                      fill="currentColor"
                      d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"
                    />
                  </svg>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="arxem-chat-body">
              {status === 'connecting' && (
                <div className="arxem-chat-loading">
                  <div className="arxem-spinner" />
                  <p>Conectando con ingeniería ARXEM...</p>
                </div>
              )}

              {status === 'setup' && (
                <motion.div
                  className="arxem-setup-container"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h4>Iniciar Chat en Vivo</h4>
                  <p className="arxem-setup-desc">
                    Ingresa tus 4 datos para conversar en tiempo real con un especialista de ARXEM®.
                  </p>

                  <form
                    onSubmit={handleInitSubmit}
                    noValidate
                    className="arxem-chat-form"
                  >
                    <div>
                      <div className="arxem-field-group">
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={initForm.name}
                          onChange={(e) => {
                            const val = sanitizeNameInput(e.target.value);
                            setInitForm((prev) => ({ ...prev, name: val }));
                            if (fieldErrors.name) {
                              setFieldErrors((p) => ({ ...p, name: undefined }));
                            }
                          }}
                          placeholder=" "
                          id="arxem_init_name"
                        />
                        <label htmlFor="arxem_init_name">
                          Nombre completo *
                        </label>
                      </div>
                      {fieldErrors.name && (
                        <p className="arxem-field-error">{fieldErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <div className="arxem-field-group">
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={initForm.email}
                          onChange={(e) => {
                            const val = sanitizeEmailInput(e.target.value);
                            setInitForm((prev) => ({ ...prev, email: val }));
                            if (fieldErrors.email) {
                              setFieldErrors((p) => ({
                                ...p,
                                email: undefined
                              }));
                            }
                          }}
                          placeholder=" "
                          id="arxem_init_email"
                        />
                        <label htmlFor="arxem_init_email">
                          Correo electrónico *
                        </label>
                      </div>
                      {fieldErrors.email && (
                        <p className="arxem-field-error">{fieldErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <div className="arxem-field-group">
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          autoComplete="tel"
                          value={initForm.phone}
                          onChange={(e) => {
                            const val = sanitizePhoneInput(e.target.value);
                            setInitForm((prev) => ({ ...prev, phone: val }));
                            if (fieldErrors.phone) {
                              setFieldErrors((p) => ({
                                ...p,
                                phone: undefined
                              }));
                            }
                          }}
                          placeholder=" "
                          id="arxem_init_phone"
                        />
                        <label htmlFor="arxem_init_phone">
                          Teléfono / WhatsApp (10 dígitos) *
                        </label>
                      </div>
                      {fieldErrors.phone && (
                        <p className="arxem-field-error">{fieldErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <div className="arxem-field-group">
                        <input
                          type="text"
                          required
                          autoComplete="address-level2"
                          value={initForm.city}
                          onChange={(e) => {
                            const val = sanitizeCityInput(e.target.value);
                            setInitForm((prev) => ({ ...prev, city: val }));
                            if (fieldErrors.city) {
                              setFieldErrors((p) => ({ ...p, city: undefined }));
                            }
                          }}
                          placeholder=" "
                          id="arxem_init_city"
                        />
                        <label htmlFor="arxem_init_city">Ciudad *</label>
                      </div>
                      {fieldErrors.city && (
                        <p className="arxem-field-error">{fieldErrors.city}</p>
                      )}
                    </div>

                    {initError && (
                      <div className="arxem-diag-card">
                        <p className="arxem-diag-text">{initError}</p>
                      </div>
                    )}

                    <p className="arxem-condition-hint">
                      Teléfono de 10 dígitos y correo válido requeridos para iniciar.
                    </p>

                    <button
                      type="submit"
                      className="arxem-submit-btn"
                      disabled={loading}
                    >
                      {loading ? (
                        <div className="arxem-btn-spinner" />
                      ) : (
                        'Comenzar Chat'
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDirectWhatsApp}
                      className="arxem-wa-alt-btn"
                    >
                      <span>O escríbenos directo por WhatsApp</span>
                    </button>
                  </form>
                </motion.div>
              )}

              {status === 'online' && session && (
                <div className="arxem-messages-history">
                  {/* Connected Visitor Sub-bar */}
                  <div className="arxem-session-bar">
                    <span className="arxem-session-meta">
                      <strong>{session.name}</strong> · {session.phone} ·{' '}
                      {session.city}
                    </span>
                    <button
                      type="button"
                      onClick={handleResetSession}
                      className="arxem-session-reset"
                    >
                      Cambiar datos
                    </button>
                  </div>

                  <div className="arxem-chat-scroll">
                    {/* Always show initial welcome bubble */}
                    <div className="arxem-msg-row business">
                      <div className="arxem-msg-bubble">
                        <p>
                          ¡Hola {customerFirstName}! Ya estás conectado en línea
                          con un especialista de ARXEM®. Escribe tu consulta
                          abajo o elige una opción rápida.
                        </p>
                      </div>
                    </div>

                    {messages.map((msg, idx) => {
                      const isVisitor = isMessageFromVisitor(msg);
                      const text = getMessageText(msg);
                      if (!text) return null;
                      const rawDate =
                        msg.createdDate || msg.createdAt || msg._createdDate;

                      return (
                        <motion.div
                          key={msg.id || idx}
                          className={`arxem-msg-row ${
                            isVisitor ? 'visitor' : 'business'
                          }`}
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="arxem-msg-bubble">
                            <p>{text}</p>
                          </div>
                          {rawDate && (
                            <span className="arxem-msg-time">
                              {new Date(rawDate).toLocaleTimeString('es-MX', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}

                    {isTyping && (
                      <div className="arxem-msg-row business">
                        <div className="arxem-msg-bubble arxem-typing-bubble">
                          <span className="arxem-typing-dot" />
                          <span className="arxem-typing-dot" />
                          <span className="arxem-typing-dot" />
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {messages.length === 0 && (
                    <div className="arxem-quick-prompts">
                      {QUICK_PROMPTS.map((prompt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="arxem-quick-btn"
                          onClick={() => void sendMessageToServer(prompt.reply)}
                        >
                          {prompt.text}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Input */}
            {status === 'online' && (
              <form onSubmit={handleSendMessage} className="arxem-chat-footer">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Escribe tu mensaje..."
                  disabled={isSending}
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || isSending}
                  className="arxem-send-btn"
                  aria-label="Enviar mensaje"
                >
                  <svg viewBox="0 0 24 24" width="21" height="21">
                    <path
                      fill="currentColor"
                      d="M2,21L23,12L2,3V10L17,12L2,14V21Z"
                    />
                  </svg>
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Buttons: WhatsApp + Wix Inbox Chat */}
      <div className="arxem-dock-buttons">
        <a
          href={buildArxemWhatsAppUrl(
            'Hola ARXEM®, solicito información y cotización sobre blindaje y protección radiológica.'
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="arxem-whatsapp-bubble"
          aria-label="Contactar por WhatsApp"
          title="WhatsApp Directo · 55 1313 5860"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.5 7 9.71C7 10.93 7.89 12.1 8 12.27C8.14 12.44 9.76 14.94 12.25 16C12.84 16.27 13.3 16.42 13.66 16.53C14.25 16.72 14.79 16.69 15.22 16.63C15.7 16.56 16.68 16.03 16.89 15.45C17.1 14.87 17.1 14.38 17.04 14.27C16.97 14.17 16.81 14.11 16.56 14C16.31 13.86 15.09 13.26 14.87 13.18C14.64 13.1 14.5 13.06 14.31 13.3C14.15 13.55 13.67 14.11 13.53 14.27C13.38 14.44 13.24 14.46 13 14.34C12.74 14.21 11.94 13.95 11 13.11C10.26 12.45 9.77 11.64 9.62 11.39C9.5 11.15 9.61 11 9.73 10.89C9.84 10.78 10 10.6 10.1 10.45C10.23 10.31 10.27 10.2 10.35 10.04C10.43 9.87 10.39 9.73 10.33 9.61C10.27 9.5 9.77 8.26 9.56 7.77C9.36 7.29 9.16 7.35 9 7.34C8.86 7.34 8.7 7.33 8.53 7.33Z"
            />
          </svg>
        </a>

        <motion.button
          type="button"
          className="arxem-wix-chat-bubble"
          onClick={() => setIsOpen((v) => !v)}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          aria-label="Abrir chat en vivo"
          title="Chat en Vivo · ARXEM Ingeniería"
        >
          {isOpen ? (
            <svg viewBox="0 0 24 24" className="arxem-chat-icon">
              <path
                fill="currentColor"
                d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"
              />
            </svg>
          ) : (
            <div className="arxem-chat-bubble-inner">
              <svg viewBox="0 0 24 24" className="arxem-chat-icon">
                <path
                  fill="currentColor"
                  d="M20 2H4C2.9 2 2 2.9 2 4V22L6 18H20C21.1 18 22 17.1 22 16V4C22 2.9 21.1 2 20 2M20 16H5.17L4 17.17V4H20V16M7 9H9V11H7V9M11 9H13V11H11V9M15 9H17V11H15V9Z"
                />
              </svg>
              <span className="arxem-bubble-ping" />
            </div>
          )}
        </motion.button>
      </div>
    </div>
  );
};
