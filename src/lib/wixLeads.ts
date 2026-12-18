import {
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  getWixAnonymousToken
} from './wixHeadless.js';

export const WIX_QUOTES_COLLECTION_CANDIDATES = [
  'cotizaciones',
  'cotizacionesvidrio',
  'CustomQuotes'
] as const;

let cotizacionesCollectionChecked = false;

/**
 * Garantiza condición de escritura abierta (insert/update ANYONE) en la colección CMS `cotizaciones`
 * para almacenar Nombre, Correo, Teléfono, Ciudad y cotizaciones desde el sitio web.
 */
async function ensureCotizacionesCollection(
  apiKey: string,
  siteId: string
): Promise<void> {
  if (!apiKey || !siteId || cotizacionesCollectionChecked) return;
  cotizacionesCollectionChecked = true;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: apiKey,
    'wix-site-id': siteId
  };

  try {
    const check = await fetchJsonSafe(
      'https://www.wixapis.com/wix-data/v2/collections/cotizaciones',
      { method: 'GET', headers },
      3500
    );
    if (check.status !== 404) return;

    await fetchJsonSafe(
      'https://www.wixapis.com/wix-data/v2/collections',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          collection: {
            id: 'cotizaciones',
            displayName: 'Cotizaciones Sitio Web',
            permissions: {
              insert: 'ANYONE',
              update: 'ANYONE',
              remove: 'ADMIN',
              read: 'ADMIN'
            },
            fields: [
              { key: 'title', displayName: 'Título', type: 'TEXT' },
              { key: 'folio', displayName: 'Folio', type: 'TEXT' },
              { key: 'tipo', displayName: 'Tipo', type: 'TEXT' },
              { key: 'nombre', displayName: 'Nombre', type: 'TEXT' },
              { key: 'correo', displayName: 'Correo', type: 'TEXT' },
              { key: 'email', displayName: 'Email', type: 'TEXT' },
              { key: 'telefono', displayName: 'Teléfono', type: 'TEXT' },
              { key: 'ciudad', displayName: 'Ciudad', type: 'TEXT' },
              { key: 'empresa', displayName: 'Empresa', type: 'TEXT' },
              { key: 'tipoSala', displayName: 'Tipo de Sala', type: 'TEXT' },
              { key: 'estado', displayName: 'Estado', type: 'TEXT' },
              { key: 'resumen', displayName: 'Resumen', type: 'TEXT' },
              {
                key: 'precioAproximadoMxn',
                displayName: 'Precio Aprox MXN',
                type: 'NUMBER'
              },
              { key: 'detallesJson', displayName: 'Detalles JSON', type: 'TEXT' },
              { key: 'fechaRegistro', displayName: 'Fecha Registro', type: 'TEXT' },
              {
                key: 'fechaActualizacion',
                displayName: 'Fecha Actualización',
                type: 'TEXT'
              }
            ]
          }
        })
      },
      4500
    );
  } catch {
    cotizacionesCollectionChecked = false;
  }
}

export interface WixLeadPayload {
  action: 'create' | 'update';
  folio: string;
  quoteType:
    | 'VIDRIO_PERSONALIZADO'
    | 'BLINDAJE_PERSONALIZADO'
    | 'COTIZACION_PRODUCTO'
    | 'CAMPANA_VIDRIO'
    | 'DESCARGA_CATALOGO'
    | 'REGISTRO_USUARIO';
  clientName: string;
  clientEmail?: string;
  clientCompany?: string;
  clientPhone: string;
  clientCity: string;
  roomType?: string;
  summary: string;
  status: 'GUARDADO_EN_CMS' | 'ENVIADO_WHATSAPP';
  estimatedTotalMXN?: number;
  specs?: Record<string, string | number>;
  wixItemId?: string;
  wixCollectionId?: string;
  wixContactId?: string;
  visitorAccessToken?: string;
}

export interface WixLeadSyncResult {
  ok: boolean;
  contactId?: string;
  wixItemId?: string;
  wixCollectionId?: string;
  contactSaved: boolean;
  cmsSaved: boolean;
}

function splitFullName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: 'Cliente', last: 'ARXEM' };
  if (parts.length === 1) return { first: parts[0], last: '' };
  return {
    first: parts[0],
    last: parts.slice(1).join(' ')
  };
}

function normalizeMxPhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  return digits || raw.trim();
}

async function fetchJsonSafe<T = Record<string, unknown>>(
  url: string,
  init: RequestInit,
  timeoutMs = 4500
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let parsed: T | null = null;
    try {
      parsed = text ? (JSON.parse(text) as T) : null;
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, data: parsed };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function syncLeadWithWix(
  payload: WixLeadPayload,
  options?: {
    wixClientId?: string;
    wixSiteId?: string;
    wixApiKey?: string;
  }
): Promise<WixLeadSyncResult> {
  const clientId = options?.wixClientId || DEFAULT_WIX_CLIENT_ID;
  const siteId = options?.wixSiteId || DEFAULT_WIX_SITE_ID;
  const apiKey = options?.wixApiKey?.trim() || '';

  const visitorToken =
    payload.visitorAccessToken?.trim() ||
    (await getWixAnonymousToken(clientId)) ||
    '';

  const authHeaders: Record<string, string> = apiKey
    ? {
        'Content-Type': 'application/json',
        Authorization: apiKey,
        'wix-site-id': siteId
      }
    : {
        'Content-Type': 'application/json',
        Authorization: visitorToken
      };

  const visitorHeaders: Record<string, string> = visitorToken
    ? {
        'Content-Type': 'application/json',
        Authorization: visitorToken
      }
    : authHeaders;

  let contactId = payload.wixContactId;
  let contactSaved = Boolean(contactId);

  // 1. Save / Reconcile Contact in Wix CRM Contacts (`Contactos`)
  if (payload.action === 'create' || !contactId) {
    const { first, last } = splitFullName(payload.clientName);
    const cleanPhone = normalizeMxPhone(payload.clientPhone);
    const cleanEmail = (payload.clientEmail || '').trim();

    const contactInfo: Record<string, unknown> = {
      name: {
        first,
        ...(last ? { last } : {})
      },
      ...(payload.clientCompany?.trim()
        ? { company: payload.clientCompany.trim() }
        : {}),
      ...(payload.roomType ? { jobTitle: payload.roomType } : {}),
      locale: 'es-MX'
    };

    if (cleanPhone) {
      contactInfo.phones = {
        items: [
          {
            tag: 'MOBILE',
            countryCode: 'MX',
            phone: cleanPhone,
            primary: true
          }
        ]
      };
    }

    if (cleanEmail && cleanEmail.includes('@')) {
      contactInfo.emails = {
        items: [
          {
            tag: 'MAIN',
            email: cleanEmail,
            primary: true
          }
        ]
      };
    }

    if (payload.clientCity?.trim()) {
      contactInfo.addresses = {
        items: [
          {
            tag: 'SHIPPING',
            address: {
              city: payload.clientCity.trim(),
              country: 'MX'
            }
          }
        ]
      };
    }

    // Official visitor-session CRM contact submission endpoint
    if (visitorHeaders.Authorization) {
      const submitRes = await fetchJsonSafe<{
        contactId?: string;
        contact?: { id?: string };
      }>('https://www.wixapis.com/contacts/v4/contact-submit', {
        method: 'POST',
        headers: visitorHeaders,
        body: JSON.stringify({
          info: contactInfo
        })
      });

      const resolvedId =
        submitRes.data?.contactId || submitRes.data?.contact?.id;
      if (submitRes.ok && resolvedId) {
        contactId = resolvedId;
        contactSaved = true;
      } else if (submitRes.ok) {
        contactSaved = true;
      }
    }

    // Fallback to Contacts v4 create if API key is configured and submit didn't return an ID
    if (!contactSaved && apiKey) {
      const createRes = await fetchJsonSafe<{
        contact?: { id?: string };
      }>('https://www.wixapis.com/contacts/v4/contacts', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          allowDuplicates: true,
          info: contactInfo
        })
      });
      if (createRes.ok) {
        contactId = createRes.data?.contact?.id || contactId;
        contactSaved = true;
      }
    }
  }

  // 2. Insert or Update Item in Wix Data CMS (ensuring open write collection)
  if (apiKey) {
    await ensureCotizacionesCollection(apiKey, siteId);
  }

  const specs = payload.specs ?? {};
  const nowIso = new Date().toISOString();
  const cmsData: Record<string, unknown> = {
    title: `${payload.folio} · ${payload.clientName}`,
    folio: payload.folio,
    tipo: payload.quoteType,
    nombre: payload.clientName,
    empresa: payload.clientCompany || '',
    telefono: payload.clientPhone,
    correo: payload.clientEmail || '',
    email: payload.clientEmail || '',
    ciudad: payload.clientCity,
    tipoSala: payload.roomType || String(specs.tipoSala ?? ''),
    estado:
      payload.status === 'ENVIADO_WHATSAPP'
        ? 'COTIZADO_WHATSAPP'
        : 'PASO_1_REGISTRADO',
    resumen: payload.summary,
    precioAproximadoMxn: Number(payload.estimatedTotalMXN || 0),
    grosorMm: Number(specs.espesorMm ?? specs.espesorPlomoMm ?? 0) || undefined,
    anchoCm:
      Number(specs.anchoCm ?? 0) ||
      (Number(specs.anchoPlacaM ?? 0)
        ? Number(specs.anchoPlacaM) * 100
        : undefined),
    altoCm:
      Number(specs.altoCm ?? 0) ||
      (Number(specs.altoPlacaM ?? 0)
        ? Number(specs.altoPlacaM) * 100
        : undefined),
    origen: specs.origen ? String(specs.origen) : undefined,
    areaM2: Number(specs.areaM2 ?? specs.areaConTraslapeM2 ?? 0) || undefined,
    pesoKg:
      Number(specs.pesoTotalKg ?? specs.pesoUnitarioKg ?? 0) || undefined,
    cantidad:
      Number(specs.cantidad ?? specs.cantidadLaminas ?? 1) || 1,
    detallesJson: JSON.stringify(specs),
    ...(contactId ? { contactId } : {}),
    fechaActualizacion: nowIso,
    ...(payload.action === 'create' ? { fechaRegistro: nowIso } : {})
  };

  // Clean undefined keys
  for (const k of Object.keys(cmsData)) {
    if (cmsData[k] === undefined) {
      delete cmsData[k];
    }
  }

  let wixItemId = payload.wixItemId;
  let wixCollectionId = payload.wixCollectionId;
  let cmsSaved = false;

  if (authHeaders.Authorization) {
    // If updating an existing Wix CMS item from Step 1
    if (payload.action === 'update' && wixItemId && wixCollectionId) {
      const saveRes = await fetchJsonSafe<{
        dataItem?: { id?: string };
      }>('https://www.wixapis.com/wix-data/v2/items/save', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          dataCollectionId: wixCollectionId,
          dataItem: {
            id: wixItemId,
            data: cmsData
          }
        })
      });

      if (saveRes.ok) {
        wixItemId = saveRes.data?.dataItem?.id || wixItemId;
        cmsSaved = true;
      } else {
        const updateRes = await fetchJsonSafe<{
          dataItem?: { id?: string };
        }>(`https://www.wixapis.com/wix-data/v2/items/${encodeURIComponent(wixItemId)}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({
            dataCollectionId: wixCollectionId,
            dataItem: {
              id: wixItemId,
              data: cmsData
            }
          })
        });
        if (updateRes.ok) {
          cmsSaved = true;
        }
      }
    }

    // If quoteType is DESCARGA_CATALOGO, also register in Wix collection `lightboxSubscribe07`
    if (payload.quoteType === 'DESCARGA_CATALOGO') {
      const catSubscribeRes = await fetchJsonSafe<{
        dataItem?: { id?: string };
      }>('https://www.wixapis.com/wix-data/v2/items', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          dataCollectionId: 'lightboxSubscribe07',
          dataItem: {
            data: {
              nombre: payload.clientName,
              telefono: payload.clientPhone,
              enterYourEmailHere: payload.clientEmail || ''
            }
          }
        })
      });
      if (catSubscribeRes.ok && catSubscribeRes.data?.dataItem?.id) {
        wixItemId = catSubscribeRes.data.dataItem.id;
        wixCollectionId = 'lightboxSubscribe07';
        cmsSaved = true;
      }
    }

    // Insert into first available Wix CMS collection candidate
    if (!cmsSaved) {
      const candidates = wixCollectionId
        ? [
            wixCollectionId,
            ...WIX_QUOTES_COLLECTION_CANDIDATES.filter(
              (c) => c !== wixCollectionId
            )
          ]
        : [...WIX_QUOTES_COLLECTION_CANDIDATES];

      for (const colId of candidates) {
        const insRes = await fetchJsonSafe<{
          dataItem?: { id?: string };
        }>('https://www.wixapis.com/wix-data/v2/items', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            dataCollectionId: colId,
            dataItem: {
              data: {
                ...cmsData,
                fechaRegistro: nowIso
              }
            }
          })
        });

        if (insRes.ok && insRes.data?.dataItem?.id) {
          wixItemId = insRes.data.dataItem.id;
          wixCollectionId = colId;
          cmsSaved = true;
          break;
        }
      }
    }

    // Final CMS safety fallback into `lightboxContact02` (insert: ANYONE) so Ciudad & Teléfono always persist
    if (!cmsSaved) {
      const fbRes = await fetchJsonSafe<{
        dataItem?: { id?: string };
      }>('https://www.wixapis.com/wix-data/v2/items', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          dataCollectionId: 'lightboxContact02',
          dataItem: {
            data: {
              name: `${payload.clientName} · ${payload.clientCity}`,
              email: payload.clientEmail || '',
              message: `[${payload.folio} · ${payload.quoteType}] ${payload.summary} | Tel: ${payload.clientPhone} | Ciudad: ${payload.clientCity}`,
              submissionTime: nowIso
            }
          }
        })
      });
      if (fbRes.ok && fbRes.data?.dataItem?.id) {
        wixItemId = fbRes.data.dataItem.id;
        wixCollectionId = 'lightboxContact02';
        cmsSaved = true;
      }
    }
  }

  return {
    ok: contactSaved || cmsSaved,
    contactId,
    wixItemId,
    wixCollectionId,
    contactSaved,
    cmsSaved
  };
}
