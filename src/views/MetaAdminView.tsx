import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AUTHORIZED_META_ADMIN_EMAIL,
  DEFAULT_TRACKING_CONFIG,
  TRACKING_CONFIG_EVENT,
  fetchPublicTrackingConfig,
  loginStrictMetaAdmin,
  logoutMetaAdmin,
  normalizeTrackingConfig,
  saveTrackingConfig,
  startWixAdminOAuthLogin,
  verifyMetaAdminSession,
  type AdminSessionStatus,
  type TrackingConfig
} from '../lib/trackingService';
import type { ActiveRoute } from '../components/Navbar';
import './MetaAdminView.css';

interface MetaAdminViewProps {
  onNavigate: (route: ActiveRoute) => void;
}

function hasUnbalancedScriptTags(code: string): boolean {
  const text = String(code || '');
  if (!text.trim()) return false;
  const openCount = (text.match(/<script\b/gi) || []).length;
  const closeCount = (text.match(/<\/script>/gi) || []).length;
  return openCount !== closeCount;
}

function extractPixelIdFromSnippet(snippet: string): string {
  const text = String(snippet || '');
  const initMatch = text.match(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{8,24})['"]/i);
  if (initMatch?.[1]) return initMatch[1];
  const imgMatch = text.match(/facebook\.com\/tr\?id=(\d{8,24})/i);
  if (imgMatch?.[1]) return imgMatch[1];
  return '';
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  id: string;
}> = ({ checked, onChange, label, description, id }) => (
  <label
    htmlFor={id}
    className={`arxem-admin-toggle ${checked ? 'is-checked' : ''}`}
  >
    <div>
      <div className="arxem-admin-toggle-title">{label}</div>
      {description && (
        <div className="arxem-admin-toggle-desc">{description}</div>
      )}
    </div>
    <div className="arxem-admin-switch-wrap">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span aria-hidden="true" className="arxem-admin-switch-track">
        <span className="arxem-admin-switch-knob" />
      </span>
    </div>
  </label>
);

export const MetaAdminView: React.FC<MetaAdminViewProps> = ({ onNavigate }) => {
  const [checkingSession, setCheckingSession] = useState(true);
  const [session, setSession] = useState<AdminSessionStatus>({
    authorized: false,
    status: 'unauthenticated',
    email: '',
    member: null,
    message: ''
  });

  const [emailInput, setEmailInput] = useState(AUTHORIZED_META_ADMIN_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);

  const [config, setConfig] = useState<TrackingConfig>({
    ...DEFAULT_TRACKING_CONFIG
  });
  const [configSource, setConfigSource] = useState('cargando');
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'error' | 'success' | 'info';
    text: string;
  } | null>(null);
  const [copiedFeedKey, setCopiedFeedKey] = useState('');
  const [fbqLive, setFbqLive] = useState(
    () => typeof window !== 'undefined' && typeof window.fbq === 'function'
  );

  useEffect(() => {
    const syncFbqState = () => {
      setFbqLive(
        typeof window !== 'undefined' && typeof window.fbq === 'function'
      );
    };
    const timer = window.setTimeout(syncFbqState, 250);
    const onConfigUpdated = () => window.setTimeout(syncFbqState, 150);
    window.addEventListener(TRACKING_CONFIG_EVENT, onConfigUpdated);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(TRACKING_CONFIG_EVENT, onConfigUpdated);
    };
  }, [config.metaEnabled, config.metaPixelId]);

  const handleCopyFeedUrl = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedFeedKey(key);
      window.setTimeout(
        () => setCopiedFeedKey((prev) => (prev === key ? '' : prev)),
        2200
      );
    } catch {
      // ignore clipboard errors
    }
  };

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true);
    try {
      const res = await fetchPublicTrackingConfig();
      if (res?.config) {
        setConfig(normalizeTrackingConfig(res.config));
        setConfigSource(res.source || 'wix-cms');
      }
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const refreshAuthAndConfig = useCallback(async () => {
    setCheckingSession(true);
    try {
      const verified = await verifyMetaAdminSession();
      setSession(verified);
      if (verified.authorized) {
        await loadConfig();
      }
    } finally {
      setCheckingSession(false);
    }
  }, [loadConfig]);

  useEffect(() => {
    void refreshAuthAndConfig();
  }, [refreshAuthAndConfig]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFeedback(null);
    setAuthLoading(true);
    try {
      const result = await loginStrictMetaAdmin({
        email: emailInput,
        password: passwordInput
      });

      if (!result.success) {
        setAuthFeedback({
          type: 'error',
          text: result.message || 'No fue posible iniciar sesión.'
        });
        return;
      }

      setPasswordInput('');
      await refreshAuthAndConfig();
    } finally {
      setAuthLoading(false);
    }
  };

  const handleOAuthLogin = async () => {
    setAuthFeedback(null);
    setOauthLoading(true);
    try {
      const res = await startWixAdminOAuthLogin('/admin-meta');
      if (!res?.success) {
        setOauthLoading(false);
        setAuthFeedback({
          type: 'info',
          text: 'No se pudo iniciar la redirección hacia Wix Login. Usa tu contraseña de acceso.'
        });
      }
    } catch {
      setOauthLoading(false);
      setAuthFeedback({
        type: 'error',
        text: 'Error al iniciar la redirección de Wix OAuth.'
      });
    }
  };

  const handleLogout = async () => {
    await logoutMetaAdmin();
    setSession({
      authorized: false,
      status: 'unauthenticated',
      email: '',
      member: null,
      message: `Sesión cerrada. Ingresa con ${AUTHORIZED_META_ADMIN_EMAIL}.`
    });
    setAuthFeedback(null);
    setSaveFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);
    setSaving(true);
    try {
      const result = await saveTrackingConfig(config);
      if (!result.success) {
        setSaveFeedback({
          type: 'error',
          text: result.message || 'No se pudo guardar la configuración.'
        });
        if (result.status === 401 || result.status === 403) {
          await refreshAuthAndConfig();
        }
        return;
      }

      if (result.config) {
        setConfig(normalizeTrackingConfig(result.config));
        setConfigSource('wix-cms');
      }
      setSaveFeedback({
        type: 'success',
        text: 'Configuración publicada en Wix (ConfiguracionMeta) y aplicada globalmente en todo ARXEM.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAutoExtractPixelId = () => {
    const found =
      extractPixelIdFromSnippet(config.metaCustomCode) ||
      extractPixelIdFromSnippet(config.customHeadCode);
    if (!found) {
      setSaveFeedback({
        type: 'info',
        text: "No se detectó un ID numérico de Pixel (fbq('init', '...')) en los snippets actuales."
      });
      return;
    }
    setConfig((prev) => ({
      ...prev,
      metaPixelId: found,
      metaEnabled: true
    }));
    setSaveFeedback({
      type: 'success',
      text: `Pixel ID detectado y cargado: ${found}. Presiona "Guardar y Publicar Globalmente" para aplicarlo.`
    });
  };

  const handleTestPageView = () => {
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') {
      setSaveFeedback({
        type: 'info',
        text: 'window.fbq aún no está activo. Activa Meta Pixel con tu Pixel ID y guarda primero.'
      });
      return;
    }
    window.fbq('track', 'PageView');
    setSaveFeedback({
      type: 'success',
      text: `Evento de prueba fbq('track', 'PageView') enviado correctamente (Pixel ${
        config.metaPixelId || 'activo'
      }).`
    });
  };

  const scriptWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (hasUnbalancedScriptTags(config.metaCustomCode)) {
      warnings.push(
        'El bloque de código adicional de Meta tiene etiquetas <script> sin cerrar.'
      );
    }
    if (hasUnbalancedScriptTags(config.customHeadCode)) {
      warnings.push(
        'El bloque de código para <head> tiene etiquetas <script> sin cerrar.'
      );
    }
    if (hasUnbalancedScriptTags(config.customBodyCode)) {
      warnings.push(
        'El bloque de código para <body> tiene etiquetas <script> sin cerrar.'
      );
    }
    return warnings;
  }, [config.metaCustomCode, config.customHeadCode, config.customBodyCode]);

  const siteOrigin =
    typeof window !== 'undefined' && !window.location.origin.includes('localhost')
      ? window.location.origin
      : 'https://arxem.mx';

  const feedAndSitemapLinks = [
    {
      key: 'meta-xml',
      label: 'Meta Commerce Manager (Feed XML)',
      url: `${siteOrigin}/catalog-feed/meta.xml`
    },
    {
      key: 'meta-csv',
      label: 'Meta Commerce Manager (Feed CSV)',
      url: `${siteOrigin}/catalog-feed/meta.csv`
    },
    {
      key: 'meta-tsv',
      label: 'Meta Commerce Manager (Feed TSV)',
      url: `${siteOrigin}/catalog-feed/meta.tsv`
    },
    {
      key: 'google-tsv',
      label: 'Google Merchant Center (Feed TSV)',
      url: `${siteOrigin}/catalog-feed/merchant.tsv`
    },
    {
      key: 'google-xml',
      label: 'Google Merchant Center (Feed XML)',
      url: `${siteOrigin}/catalog-feed/merchant.xml`
    },
    {
      key: 'google-csv',
      label: 'Google Merchant Center (Feed CSV)',
      url: `${siteOrigin}/catalog-feed/merchant.csv`
    },
    {
      key: 'sitemap-index',
      label: 'Sitemap Principal (Índice XML)',
      url: `${siteOrigin}/sitemap.xml`
    },
    {
      key: 'sitemap-pages',
      label: 'Sitemap Páginas Generales',
      url: `${siteOrigin}/sitemap-pages.xml`
    },
    {
      key: 'sitemap-landings',
      label: 'Sitemap Landings y Calculadoras',
      url: `${siteOrigin}/sitemap-landings.xml`
    },
    {
      key: 'sitemap-categorias',
      label: 'Sitemap Categorías',
      url: `${siteOrigin}/sitemap-categorias.xml`
    },
    {
      key: 'sitemap-industrias',
      label: 'Sitemap Industrias',
      url: `${siteOrigin}/sitemap-industrias.xml`
    },
    {
      key: 'sitemap-productos',
      label: 'Sitemap Productos (con Título e Imagen)',
      url: `${siteOrigin}/sitemap-productos.xml`
    }
  ];

  return (
    <div className="arxem-admin-page">
      <div className="arxem-admin-container">
        {/* Top Bar */}
        <div className="arxem-admin-topbar">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="arxem-admin-back"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Volver a ARXEM
          </button>

          <div className="arxem-admin-lock-badge">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#60A5FA"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Acceso exclusivo: {AUTHORIZED_META_ADMIN_EMAIL}
          </div>
        </div>

        {/* Hero Card */}
        <div className="arxem-admin-hero">
          <div className="arxem-admin-hero-inner">
            <div>
              <span className="arxem-admin-eyebrow">
                ✦ Consola Privada · Meta Pixel &amp; Tracking Global
              </span>
              <h1>Administrador de Meta Pixel y Código Global</h1>
              <p>
                Administra tu Pixel de Meta (Facebook Ads), códigos de Google Tag
                Manager / GA4 / Ads en <code>&lt;head&gt;</code> y{' '}
                <code>&lt;body&gt;</code>, y consulta tus enlaces de feeds y
                sitemaps de ARXEM® México.
              </p>
            </div>

            {session.authorized && session.member && (
              <div className="arxem-admin-session-box">
                <div className="arxem-admin-session-label">SESIÓN AUTORIZADA</div>
                <div className="arxem-admin-session-name">
                  {session.member.name}
                </div>
                <div className="arxem-admin-session-email">
                  {session.member.email}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="arxem-admin-logout-btn"
                >
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Loading State */}
        {checkingSession && (
          <div className="arxem-admin-loading">
            Verificando rol autorizado...
          </div>
        )}

        {/* Auth Gate */}
        {!checkingSession && !session.authorized && (
          <div className="arxem-admin-auth-card">
            {session.status === 'forbidden' ? (
              <div className="arxem-admin-forbidden">
                <div className="arxem-admin-forbidden-title">
                  ⚠ Acceso Denegado · Rol No Autorizado
                </div>
                <p>
                  La sesión actual ({session.email || 'otra cuenta'}) no
                  corresponde al rol autorizado. Solo{' '}
                  <strong>{AUTHORIZED_META_ADMIN_EMAIL}</strong> puede modificar
                  el seguimiento y códigos globales.
                </p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="arxem-admin-submit-btn"
                >
                  Cerrar sesión actual e ingresar con Wix Partner
                </button>
              </div>
            ) : (
              <div>
                <div className="arxem-admin-auth-badge">
                  ✦ Autenticación Requerida
                </div>
                <h2 className="arxem-admin-auth-title">
                  Inicia sesión con tu cuenta administrativa
                </h2>
                <p className="arxem-admin-auth-desc">
                  Ingresa las credenciales autorizadas asociadas a{' '}
                  <strong>{AUTHORIZED_META_ADMIN_EMAIL}</strong>.
                </p>
              </div>
            )}

            {authFeedback && (
              <div
                className={`arxem-admin-alert arxem-admin-alert--${authFeedback.type}`}
              >
                <span>{authFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="arxem-admin-form">
              <div>
                <label htmlFor="arxem-admin-email" className="arxem-admin-label">
                  Usuario / Correo autorizado
                </label>
                <input
                  id="arxem-admin-email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={AUTHORIZED_META_ADMIN_EMAIL}
                  className="arxem-admin-input"
                />
              </div>

              <div>
                <label
                  htmlFor="arxem-admin-password"
                  className="arxem-admin-label"
                >
                  Contraseña de acceso
                </label>
                <div className="arxem-admin-password-wrap">
                  <input
                    id="arxem-admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    className="arxem-admin-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Ocultar contraseña' : 'Ver contraseña'
                    }
                    className="arxem-admin-eye-btn"
                  >
                    {showPassword ? (
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="arxem-admin-submit-btn"
              >
                {authLoading ? 'Verificando acceso...' : 'Entrar al Administrador'}
              </button>
            </form>

            <div className="arxem-admin-divider">
              <span />o acceso con Wix OAuth<span />
            </div>

            <button
              type="button"
              onClick={handleOAuthLogin}
              disabled={oauthLoading}
              className="arxem-admin-oauth-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              {oauthLoading
                ? 'Redirigiendo a Wix...'
                : 'Continuar con Google (Wix)'}
            </button>
          </div>
        )}

        {/* Authorized Editor Console */}
        {!checkingSession && session.authorized && (
          <form onSubmit={handleSave} className="arxem-admin-console">
            {/* Status Cards */}
            <div className="arxem-admin-status-grid">
              <div className="arxem-admin-stat-card">
                <div className="arxem-admin-stat-label">Estado Meta Pixel</div>
                <div
                  className={`arxem-admin-stat-val ${
                    config.metaEnabled && config.metaPixelId
                      ? 'is-active'
                      : 'is-muted'
                  }`}
                >
                  ●{' '}
                  {config.metaEnabled && config.metaPixelId
                    ? `Activo (${config.metaPixelId})`
                    : 'Desactivado'}
                </div>
              </div>

              <div className="arxem-admin-stat-card">
                <div className="arxem-admin-stat-label">
                  SDK Meta en Navegador (fbq)
                </div>
                <div
                  className={`arxem-admin-stat-val ${
                    fbqLive ? 'is-active' : 'is-muted'
                  }`}
                >
                  {fbqLive
                    ? '✓ Cargado y escuchando rutas'
                    : 'En espera de activación'}
                </div>
              </div>

              <div className="arxem-admin-stat-card">
                <div className="arxem-admin-stat-label">Sincronización</div>
                <div className="arxem-admin-stat-val">
                  {config.updatedAt
                    ? `Actualizado: ${new Date(
                        config.updatedAt
                      ).toLocaleString('es-MX')}`
                    : `ConfiguracionMeta (${configSource})`}
                </div>
              </div>
            </div>

            {saveFeedback && (
              <div
                className={`arxem-admin-alert arxem-admin-alert--${saveFeedback.type}`}
              >
                <span>{saveFeedback.text}</span>
              </div>
            )}

            {scriptWarnings.length > 0 && (
              <div className="arxem-admin-warning-box">
                <strong>Revisión de sintaxis:</strong>{' '}
                {scriptWarnings.join(' ')}
              </div>
            )}

            {/* Section 1: Meta Pixel */}
            <section className="arxem-admin-card">
              <div className="arxem-admin-card-header">
                <div>
                  <h2 className="arxem-admin-card-title">
                    1. Meta Pixel (Facebook Ads)
                  </h2>
                  <p className="arxem-admin-card-sub">
                    Activa tu Pixel ID oficial con seguimiento automático de{' '}
                    <code>PageView</code> en cada navegación de ARXEM México.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAutoExtractPixelId}
                  className="arxem-admin-secondary-btn"
                >
                  ✦ Extraer ID de snippet pegado
                </button>
              </div>

              <ToggleSwitch
                id="arxem-toggle-meta-enabled"
                checked={config.metaEnabled}
                onChange={(val) =>
                  setConfig((prev) => ({ ...prev, metaEnabled: val }))
                }
                label="Activar Meta Pixel en todo el sitio"
                description="Inyecta fbevents.js, inicializa tu Pixel ID y registra PageView + eventos de tienda."
              />

              <div>
                <label
                  htmlFor="arxem-meta-pixel-id"
                  className="arxem-admin-label"
                >
                  Meta Pixel ID (solo dígitos)
                </label>
                <input
                  id="arxem-meta-pixel-id"
                  type="text"
                  inputMode="numeric"
                  value={config.metaPixelId}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      metaPixelId: e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 24)
                    }))
                  }
                  placeholder="Ej. 123456789012345"
                  className="arxem-admin-input arxem-admin-input--mono"
                />
              </div>

              {config.metaPixelId && (
                <div className="arxem-admin-preview-box">
                  <div className="arxem-admin-preview-comment">
                    // Vista previa automática al activar:
                  </div>
                  <div>{`fbq('init', '${config.metaPixelId}');`}</div>
                  <div>{`fbq('track', 'PageView');`}</div>
                </div>
              )}

              <div>
                <label
                  htmlFor="arxem-meta-custom-code"
                  className="arxem-admin-label"
                >
                  Código adicional de Meta (verificación de dominio, eventos o
                  snippet completo)
                </label>
                <textarea
                  id="arxem-meta-custom-code"
                  rows={5}
                  value={config.metaCustomCode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      metaCustomCode: e.target.value
                    }))
                  }
                  placeholder={
                    '<!-- Ejemplo: <meta name="facebook-domain-verification" content="..." /> o eventos personalizados fbq(...) -->'
                  }
                  className="arxem-admin-textarea arxem-admin-textarea--mono"
                />
              </div>
            </section>

            {/* Section 2: Custom Head & Body Scripts */}
            <section className="arxem-admin-card">
              <div>
                <h2 className="arxem-admin-card-title">
                  2. Código Personalizado Global (&lt;head&gt; y &lt;body&gt;)
                </h2>
                <p className="arxem-admin-card-sub">
                  Agrega etiquetas de Google Tag Manager, Google Analytics 4,
                  Google Ads, TikTok Pixel, verificación de Search Console o
                  scripts adicionales en todo el sitio.
                </p>
              </div>

              <ToggleSwitch
                id="arxem-toggle-custom-enabled"
                checked={config.customEnabled}
                onChange={(val) =>
                  setConfig((prev) => ({ ...prev, customEnabled: val }))
                }
                label="Activar código personalizado en todo el sitio"
                description="Ejecuta los bloques de <head> y <body> para todos los visitantes."
              />

              <div>
                <label
                  htmlFor="arxem-custom-head-code"
                  className="arxem-admin-label"
                >
                  Scripts / Etiquetas en &lt;head&gt;
                </label>
                <textarea
                  id="arxem-custom-head-code"
                  rows={6}
                  value={config.customHeadCode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      customHeadCode: e.target.value
                    }))
                  }
                  placeholder={
                    '<!-- Pega aquí tu código <script>...</script> o <meta ...> para el <head> -->'
                  }
                  className="arxem-admin-textarea arxem-admin-textarea--mono"
                />
              </div>

              <div>
                <label
                  htmlFor="arxem-custom-body-code"
                  className="arxem-admin-label"
                >
                  Scripts / Noscript en &lt;body&gt;
                </label>
                <textarea
                  id="arxem-custom-body-code"
                  rows={5}
                  value={config.customBodyCode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      customBodyCode: e.target.value
                    }))
                  }
                  placeholder={
                    '<!-- Pega aquí tu <noscript>...</noscript> o <script>...</script> para el <body> -->'
                  }
                  className="arxem-admin-textarea arxem-admin-textarea--mono"
                />
              </div>
            </section>

            {/* Section 3: Native E-Commerce Events */}
            <section className="arxem-admin-card">
              <div>
                <h2 className="arxem-admin-card-title">
                  3. Eventos eCommerce Conectados al Catálogo (Pixel + DataLayer)
                </h2>
                <p className="arxem-admin-card-sub">
                  Cada evento dispara automáticamente con el{' '}
                  <code>content_ids</code> idéntico al SKU / ID de tus feeds.
                </p>
              </div>

              <div className="arxem-admin-events-grid">
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">PageView</div>
                  <div className="arxem-admin-event-desc">
                    Disparo automático en cada cambio de ruta y recarga.
                  </div>
                </div>
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">ViewContent</div>
                  <div className="arxem-admin-event-desc">
                    Al abrir cualquier ficha <code>/producto/:slug</code> con
                    precio e ID real.
                  </div>
                </div>
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">AddToCart</div>
                  <div className="arxem-admin-event-desc">
                    Al agregar vidrios, láminas, mandiles o equipos al carrito.
                  </div>
                </div>
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">InitiateCheckout</div>
                  <div className="arxem-admin-event-desc">
                    Al pulsar «Pagar en Línea» hacia el checkout seguro.
                  </div>
                </div>
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">Lead</div>
                  <div className="arxem-admin-event-desc">
                    Al solicitar cotización directa de medidas o productos por
                    WhatsApp.
                  </div>
                </div>
                <div className="arxem-admin-event-pill">
                  <div className="arxem-admin-event-name">Purchase</div>
                  <div className="arxem-admin-event-desc">
                    Confirmación de compra completada en <code>/thank-you</code>.
                  </div>
                </div>
              </div>
            </section>

            {/* Section 4: Dynamic Catalog Feeds & Sitemaps */}
            <section className="arxem-admin-card">
              <div>
                <h2 className="arxem-admin-card-title">
                  4. Enlaces de Feeds de Catálogo y Sitemaps SEO
                </h2>
                <p className="arxem-admin-card-sub">
                  Copia cualquier enlace directamente para Meta Commerce
                  Manager, Google Merchant Center o Google Search Console.
                </p>
              </div>

              {feedAndSitemapLinks.map((feed) => (
                <div key={feed.key} className="arxem-admin-feed-item">
                  <div className="arxem-admin-feed-label">{feed.label}</div>
                  <div className="arxem-admin-feed-row">
                    <input
                      type="text"
                      readOnly
                      value={feed.url}
                      onFocus={(e) => e.target.select()}
                      className="arxem-admin-feed-input"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyFeedUrl(feed.key, feed.url)}
                      className={`arxem-admin-feed-btn ${
                        copiedFeedKey === feed.key ? 'is-copied' : ''
                      }`}
                    >
                      {copiedFeedKey === feed.key ? '✓ Copiado' : 'Copiar URL'}
                    </button>
                    <a
                      href={feed.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="arxem-admin-feed-btn"
                    >
                      Abrir ↗
                    </a>
                  </div>
                </div>
              ))}
            </section>

            {/* Footer Action Bar */}
            <div className="arxem-admin-actions-bar">
              <div className="arxem-admin-actions-left">
                <button
                  type="button"
                  onClick={loadConfig}
                  disabled={loadingConfig || saving}
                  className="arxem-admin-secondary-btn"
                >
                  {loadingConfig
                    ? 'Recargando...'
                    : '↻ Recargar configuración'}
                </button>

                <button
                  type="button"
                  onClick={handleTestPageView}
                  className="arxem-admin-secondary-btn"
                >
                  ● Probar evento PageView
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="arxem-admin-publish-btn"
              >
                {saving
                  ? 'Publicando...'
                  : 'Guardar y Publicar Globalmente'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
