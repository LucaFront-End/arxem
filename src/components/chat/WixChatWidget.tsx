import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  saveQuoteToCMS,
  openWhatsAppWithQuote,
  WHATSAPP_PRIMARY
} from '../../data/taxonomyData';
import { syncArxemLeadAndQuote } from '../../lib/wixVisitorSession';
import './WixChatWidget.css';

const CONVO_STORAGE_KEY = 'arxem_chat_convo_id';
const CONTACT_STORAGE_KEY = 'arxem_chat_contact_id';
const CALC_LEAD_STORAGE_KEY = 'arxem_calc_lead_v1';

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
      '¡Hola! Quisiera consultar disponibilidad y medidas en stock de vidrios emplomados (8 mm, 10 mm y 12 mm).'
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

export const WixChatWidget: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [conversationId, setConversationId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(CONVO_STORAGE_KEY) || '';
  });
  const [status, setStatus] = useState<
    'connecting' | 'setup' | 'online' | 'fallback'
  >('connecting');
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const [initForm, setInitForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: ''
  });
  const [initError, setInitError] = useState('');

  const [fallbackForm, setFallbackForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    message: ''
  });
  const [fallbackSubmitted, setFallbackSubmitted] = useState(false);
  const [fallbackSubmitting, setFallbackSubmitting] = useState(false);
  const [fallbackError, setFallbackError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      const timer = setTimeout(() => inputRef.current?.focus(), 250);
      return () => clearTimeout(timer);
    }
  }, [messages, isOpen, isTyping]);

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
        name: prev.name || parsed.clientName || '',
        phone: prev.phone || parsed.clientPhone || '',
        email: prev.email || parsed.clientEmail || '',
        city: prev.city || parsed.clientCity || ''
      }));
      setFallbackForm((prev) => ({
        ...prev,
        name: prev.name || parsed.clientName || '',
        phone: prev.phone || parsed.clientPhone || '',
        email: prev.email || parsed.clientEmail || '',
        city: prev.city || parsed.clientCity || ''
      }));
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Verify existing stored Wix Inbox conversation on mount
  useEffect(() => {
    let cancelled = false;

    const verifyStoredConversation = async () => {
      if (!conversationId) {
        if (!cancelled) setStatus('setup');
        return;
      }

      try {
        const res = await fetch(
          `/api/chat?action=list&conversationId=${encodeURIComponent(
            conversationId
          )}`
        );
        if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const data = (await res.json()) as { messages?: InboxMessage[] };
            if (Array.isArray(data.messages)) {
              const sorted = [...data.messages].sort((a, b) => {
                const dA = new Date(
                  a.createdDate || a.createdAt || a._createdDate || 0
                ).getTime();
                const dB = new Date(
                  b.createdDate || b.createdAt || b._createdDate || 0
                ).getTime();
                return dA - dB;
              });
              if (!cancelled) {
                setMessages(sorted);
                setStatus('online');
              }
              return;
            }
          }
        }
        window.localStorage.removeItem(CONVO_STORAGE_KEY);
        window.localStorage.removeItem(CONTACT_STORAGE_KEY);
        if (!cancelled) {
          setConversationId('');
          setStatus('setup');
        }
      } catch {
        if (!cancelled) setStatus('setup');
      }
    };

    void verifyStoredConversation();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchMessages = async (convoId: string) => {
    if (!convoId) return;
    try {
      const res = await fetch(
        `/api/chat?action=list&conversationId=${encodeURIComponent(convoId)}`
      );
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = (await res.json()) as { messages?: InboxMessage[] };
          if (Array.isArray(data.messages)) {
            const sorted = [...data.messages].sort((a, b) => {
              const dA = new Date(
                a.createdDate || a.createdAt || a._createdDate || 0
              ).getTime();
              const dB = new Date(
                b.createdDate || b.createdAt || b._createdDate || 0
              ).getTime();
              return dA - dB;
            });
            setMessages(sorted);
          }
        }
      }
    } catch {
      // Ignore transient polling errors
    }
  };

  // Poll every 5 seconds while chat window is open and online (matches Kamibi)
  useEffect(() => {
    if (status !== 'online' || !isOpen || !conversationId) return;
    const interval = setInterval(() => {
      void fetchMessages(conversationId);
    }, 5000);
    return () => clearInterval(interval);
  }, [status, isOpen, conversationId]);

  const persistLeadToSession = (
    name: string,
    phone: string,
    email: string,
    city: string
  ) => {
    try {
      const prevRaw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      const prev = prevRaw ? (JSON.parse(prevRaw) as Record<string, string>) : {};
      window.sessionStorage.setItem(
        CALC_LEAD_STORAGE_KEY,
        JSON.stringify({
          ...prev,
          clientName: name.trim(),
          clientPhone: phone.trim(),
          clientEmail: email.trim(),
          clientCity: city.trim()
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  };

  const initializeConversation = async (
    name: string,
    phone: string,
    email: string,
    city: string
  ) => {
    setLoading(true);
    setInitError('');
    persistLeadToSession(name, phone, email, city);

    // Ensure phone + city are always registered in Contacts even if the email existed
    const leadRecord = saveQuoteToCMS({
      type: 'COTIZACION_PRODUCTO',
      clientName: name.trim(),
      clientEmail: email.trim(),
      clientCompany: 'Chat en Línea ARXEM',
      clientPhone: phone.trim(),
      clientCity: city.trim(),
      summary: `Inicio de Chat Web (${city.trim()})`,
      specs: {
        origen: 'chat-en-vivo',
        ciudad: city.trim()
      },
      estimatedTotalMXN: 0,
      status: 'GUARDADO_EN_CMS'
    });
    void syncArxemLeadAndQuote(leadRecord.id, {
      action: 'create',
      folio: leadRecord.id,
      quoteType: 'COTIZACION_PRODUCTO',
      clientName: name.trim(),
      clientEmail: email.trim(),
      clientCompany: 'Chat en Línea ARXEM',
      clientPhone: phone.trim(),
      clientCity: city.trim(),
      summary: `Inicio de Chat Web (${city.trim()})`,
      status: 'GUARDADO_EN_CMS',
      estimatedTotalMXN: 0,
      specs: {
        origen: 'chat-en-vivo',
        ciudad: city.trim()
      }
    });

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'init', name, phone, email, city })
      });

      const ct = res.headers.get('content-type') || '';
      let data: {
        conversationId?: string;
        contactId?: string;
        error?: string;
        details?: string;
      } = {};

      if (ct.includes('application/json')) {
        data = await res.json();
      } else {
        const textErr = await res.text();
        throw new Error(textErr || 'Error al conectar con el servidor de chat');
      }

      if (!res.ok) {
        let errMsg = data.error || 'No se pudo iniciar la conversación';
        if (data.details) errMsg += ` - ${data.details}`;
        throw new Error(errMsg);
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
        window.localStorage.setItem(CONVO_STORAGE_KEY, data.conversationId);
        if (data.contactId) {
          window.localStorage.setItem(CONTACT_STORAGE_KEY, data.contactId);
        }
        setStatus('online');
        await fetchMessages(data.conversationId);
      } else {
        throw new Error('No se recibió el identificador de conversación');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error al iniciar el chat';
      setFallbackForm((prev) => ({
        ...prev,
        name: name || prev.name,
        phone: phone || prev.phone,
        email: email || prev.email,
        city: city || prev.city
      }));
      if (
        message.includes('not configured') ||
        message.includes('WIX_API_KEY') ||
        message.includes('404')
      ) {
        setStatus('fallback');
      } else {
        setInitError(
          'No pudimos conectar el chat en este momento. Puedes dejarnos tu mensaje o abrir WhatsApp directo.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const sendMessageToServer = async (text: string) => {
    setIsSending(true);
    const tempMessage: InboxMessage = {
      id: `temp-${Date.now()}`,
      direction: 'PARTICIPANT_TO_BUSINESS',
      createdAt: new Date().toISOString(),
      content: {
        basic: {
          items: [{ text }]
        }
      }
    };
    setMessages((prev) => [...prev, tempMessage]);
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', conversationId, text })
      });

      if (!res.ok) {
        throw new Error('No se pudo enviar el mensaje');
      }
      await fetchMessages(conversationId);
    } catch {
      // Keep optimistic bubble visible
    } finally {
      setIsSending(false);
      setTimeout(() => setIsTyping(false), 1400);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending || !conversationId) return;
    const messageText = inputText.trim();
    setInputText('');
    await sendMessageToServer(messageText);
  };

  const handleInitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      initForm.name.trim() &&
      initForm.phone.trim() &&
      initForm.email.trim() &&
      initForm.city.trim()
    ) {
      void initializeConversation(
        initForm.name,
        initForm.phone,
        initForm.email,
        initForm.city
      );
    }
  };

  const handleFallbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !fallbackForm.name.trim() ||
      !fallbackForm.phone.trim() ||
      !fallbackForm.email.trim() ||
      !fallbackForm.city.trim() ||
      !fallbackForm.message.trim() ||
      fallbackSubmitting
    ) {
      return;
    }

    setFallbackSubmitting(true);
    setFallbackError('');
    persistLeadToSession(
      fallbackForm.name,
      fallbackForm.phone,
      fallbackForm.email,
      fallbackForm.city
    );

    try {
      const localRec = saveQuoteToCMS({
        type: 'COTIZACION_PRODUCTO',
        clientName: fallbackForm.name.trim() || 'Visitante Chat Web',
        clientEmail: fallbackForm.email.trim(),
        clientCompany: 'Chat en Sitio Web',
        clientPhone: fallbackForm.phone.trim() || 'Por Correo',
        clientCity: fallbackForm.city.trim() || 'México',
        summary: `Mensaje desde Chat Web: ${fallbackForm.message.slice(0, 100)}`,
        specs: {
          origen: 'chat-web',
          ciudad: fallbackForm.city.trim(),
          mensaje: fallbackForm.message.trim()
        },
        estimatedTotalMXN: 0,
        status: 'GUARDADO_EN_CMS'
      });

      await syncArxemLeadAndQuote(localRec.id, {
        action: 'create',
        folio: localRec.id,
        quoteType: 'COTIZACION_PRODUCTO',
        clientName: fallbackForm.name.trim() || 'Visitante Chat Web',
        clientEmail: fallbackForm.email.trim(),
        clientCompany: 'Chat Web ARXEM',
        clientPhone: fallbackForm.phone.trim() || '0000000000',
        clientCity: fallbackForm.city.trim() || 'México',
        summary: `Chat Web: ${fallbackForm.message.trim()}`,
        status: 'GUARDADO_EN_CMS',
        estimatedTotalMXN: 0,
        specs: {
          origen: 'chat-web',
          ciudad: fallbackForm.city.trim(),
          mensaje: fallbackForm.message.trim()
        }
      });

      setFallbackSubmitted(true);
      setFallbackForm((prev) => ({ ...prev, message: '' }));
    } catch {
      setFallbackError(
        'No pudimos registrar el mensaje. Puedes escribirnos directo por WhatsApp.'
      );
    } finally {
      setFallbackSubmitting(false);
    }
  };

  const handleDirectWhatsApp = () => {
    openWhatsAppWithQuote(
      'Hola *ARXEM®*, necesito asesoría y cotización sobre blindaje y protección radiológica.'
    );
  };

  const getMessageText = (msg: InboxMessage): string =>
    msg.content?.basic?.items?.[0]?.text ||
    msg.content?.basic?.text ||
    msg.text ||
    '';

  const isMessageFromVisitor = (msg: InboxMessage): boolean => {
    const dir = msg.direction || '';
    return (
      dir === 'PARTICIPANT_TO_BUSINESS' ||
      dir === 'visitor' ||
      msg.sender?.role === 'visitor' ||
      Boolean(msg.id?.startsWith('temp-'))
    );
  };

  return (
    <div className="arxem-floating-dock">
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
                    Ingresa tus datos para conversar en línea con un especialista de ARXEM.
                  </p>

                  <form onSubmit={handleInitSubmit} className="arxem-chat-form">
                    <div className="arxem-field-group">
                      <input
                        type="text"
                        required
                        value={initForm.name}
                        onChange={(e) =>
                          setInitForm((prev) => ({
                            ...prev,
                            name: e.target.value
                          }))
                        }
                        placeholder=" "
                        id="arxem_init_name"
                      />
                      <label htmlFor="arxem_init_name">Nombre completo *</label>
                    </div>

                    <div className="arxem-field-group">
                      <input
                        type="tel"
                        required
                        value={initForm.phone}
                        onChange={(e) =>
                          setInitForm((prev) => ({
                            ...prev,
                            phone: e.target.value
                          }))
                        }
                        placeholder=" "
                        id="arxem_init_phone"
                      />
                      <label htmlFor="arxem_init_phone">
                        Teléfono / WhatsApp *
                      </label>
                    </div>

                    <div className="arxem-field-group">
                      <input
                        type="email"
                        required
                        value={initForm.email}
                        onChange={(e) =>
                          setInitForm((prev) => ({
                            ...prev,
                            email: e.target.value
                          }))
                        }
                        placeholder=" "
                        id="arxem_init_email"
                      />
                      <label htmlFor="arxem_init_email">
                        Correo electrónico *
                      </label>
                    </div>

                    <div className="arxem-field-group">
                      <input
                        type="text"
                        required
                        value={initForm.city}
                        onChange={(e) =>
                          setInitForm((prev) => ({
                            ...prev,
                            city: e.target.value
                          }))
                        }
                        placeholder=" "
                        id="arxem_init_city"
                      />
                      <label htmlFor="arxem_init_city">Ciudad *</label>
                    </div>

                    {initError && (
                      <div className="arxem-diag-card">
                        <p className="arxem-diag-text">{initError}</p>
                        <button
                          type="button"
                          onClick={() => setStatus('fallback')}
                          className="arxem-diag-btn"
                        >
                          Dejar mensaje directo →
                        </button>
                      </div>
                    )}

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

              {status === 'fallback' && (
                <div className="arxem-setup-container">
                  <h4>Dejar un mensaje a Ingeniería</h4>
                  <p className="arxem-setup-desc">
                    Compártenos tus datos y requerimiento para brindarte atención inmediata.
                  </p>

                  {fallbackSubmitted ? (
                    <div className="arxem-chat-welcome">
                      <div className="arxem-welcome-logo">✓</div>
                      <h4>¡Mensaje enviado!</h4>
                      <p>
                        Recibimos tu solicitud. Si deseas atención inmediata también puedes continuar por WhatsApp.
                      </p>
                      <div style={{ marginTop: 16, width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <button
                          type="button"
                          onClick={handleDirectWhatsApp}
                          className="arxem-submit-btn"
                        >
                          Continuar en WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => setFallbackSubmitted(false)}
                          className="arxem-wa-alt-btn"
                        >
                          Enviar otro mensaje
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleFallbackSubmit}
                      className="arxem-chat-form"
                    >
                      <div className="arxem-field-group">
                        <input
                          type="text"
                          required
                          value={fallbackForm.name}
                          onChange={(e) =>
                            setFallbackForm((prev) => ({
                              ...prev,
                              name: e.target.value
                            }))
                          }
                          placeholder=" "
                          id="arxem_fb_name"
                        />
                        <label htmlFor="arxem_fb_name">Nombre completo *</label>
                      </div>

                      <div className="arxem-field-group">
                        <input
                          type="tel"
                          required
                          value={fallbackForm.phone}
                          onChange={(e) =>
                            setFallbackForm((prev) => ({
                              ...prev,
                              phone: e.target.value
                            }))
                          }
                          placeholder=" "
                          id="arxem_fb_phone"
                        />
                        <label htmlFor="arxem_fb_phone">
                          Teléfono / WhatsApp *
                        </label>
                      </div>

                      <div className="arxem-field-group">
                        <input
                          type="email"
                          required
                          value={fallbackForm.email}
                          onChange={(e) =>
                            setFallbackForm((prev) => ({
                              ...prev,
                              email: e.target.value
                            }))
                          }
                          placeholder=" "
                          id="arxem_fb_email"
                        />
                        <label htmlFor="arxem_fb_email">
                          Correo electrónico *
                        </label>
                      </div>

                      <div className="arxem-field-group">
                        <input
                          type="text"
                          required
                          value={fallbackForm.city}
                          onChange={(e) =>
                            setFallbackForm((prev) => ({
                              ...prev,
                              city: e.target.value
                            }))
                          }
                          placeholder=" "
                          id="arxem_fb_city"
                        />
                        <label htmlFor="arxem_fb_city">Ciudad *</label>
                      </div>

                      <div className="arxem-field-group textarea-group">
                        <textarea
                          required
                          rows={3}
                          value={fallbackForm.message}
                          onChange={(e) =>
                            setFallbackForm((prev) => ({
                              ...prev,
                              message: e.target.value
                            }))
                          }
                          placeholder=" "
                          id="arxem_fb_msg"
                        />
                        <label htmlFor="arxem_fb_msg">
                          ¿Qué producto o medida necesitas? *
                        </label>
                      </div>

                      {fallbackError && (
                        <p className="arxem-diag-text">{fallbackError}</p>
                      )}

                      <button
                        type="submit"
                        className="arxem-submit-btn"
                        disabled={fallbackSubmitting}
                      >
                        {fallbackSubmitting ? (
                          <div className="arxem-btn-spinner" />
                        ) : (
                          'Enviar Consulta'
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDirectWhatsApp}
                        className="arxem-wa-alt-btn"
                      >
                        <span>Abrir WhatsApp Directo</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {status === 'online' && (
                <div className="arxem-messages-history">
                  {messages.length === 0 ? (
                    <div className="arxem-chat-welcome">
                      <div className="arxem-welcome-logo">AX</div>
                      <h4>¡Bienvenido a ARXEM®!</h4>
                      <p>
                        ¿En qué podemos apoyarte hoy? Elige una consulta rápida o escribe directamente tu requerimiento.
                      </p>
                    </div>
                  ) : (
                    <div className="arxem-chat-scroll">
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
                  )}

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
          href={`https://wa.me/${WHATSAPP_PRIMARY}?text=${encodeURIComponent(
            'Hola ARXEM®, solicito información y cotización sobre blindaje y protección radiológica.'
          )}`}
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
