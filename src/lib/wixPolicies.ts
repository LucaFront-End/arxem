import {
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  getWixAnonymousToken
} from './wixHeadless.js';

export type PolicyRouteSlug =
  | 'politica-envios'
  | 'politica-devoluciones'
  | 'aviso-privacidad';

export type WixPolicyCollectionId =
  | 'Politicadeenvios'
  | 'Devoluciones'
  | 'Avisodeprivacidad';

export interface PolicyExtraField {
  key: string;
  label: string;
  value: string;
}

export interface PolicySectionItem {
  id: string;
  orden: number;
  numero: string;
  title: string;
  subtitulo?: string;
  contenido: string;
  bullets: string[];
  notaDestacada?: string;
  ultimaActualizacion?: string;
  updatedAtIso?: string;
  extraFields: PolicyExtraField[];
}

export interface PolicyCollectionMeta {
  routeSlug: PolicyRouteSlug;
  collectionId: WixPolicyCollectionId;
  canonicalPath: string;
  eyebrow: string;
  thinHeading: string;
  boldHeading: string;
  shortLabel: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  normBadge: string;
}

export interface ResolvedPolicyDocument {
  meta: PolicyCollectionMeta;
  sections: PolicySectionItem[];
  source: 'wix_cms_live' | 'wix_cms_seeded' | 'fallback_seed';
  lastUpdatedLabel: string;
  totalCmsItems: number;
}

export interface WixCollectionFieldSpec {
  key: string;
  displayName: string;
  type: 'TEXT' | 'NUMBER' | 'BOOLEAN';
}

export const POLICY_CMS_FIELD_SPECS: WixCollectionFieldSpec[] = [
  { key: 'orden', displayName: 'Orden', type: 'NUMBER' },
  { key: 'numero', displayName: 'Número', type: 'TEXT' },
  { key: 'subtitulo', displayName: 'Subtítulo', type: 'TEXT' },
  { key: 'contenido', displayName: 'Contenido', type: 'TEXT' },
  { key: 'puntosClave', displayName: 'Puntos Clave', type: 'TEXT' },
  { key: 'notaDestacada', displayName: 'Nota Destacada', type: 'TEXT' },
  {
    key: 'ultimaActualizacion',
    displayName: 'Última Actualización',
    type: 'TEXT'
  },
  { key: 'activo', displayName: 'Activo', type: 'BOOLEAN' }
];

export const POLICY_META_BY_ROUTE: Record<
  PolicyRouteSlug,
  PolicyCollectionMeta
> = {
  'politica-envios': {
    routeSlug: 'politica-envios',
    collectionId: 'Politicadeenvios',
    canonicalPath: '/politica-de-envios',
    eyebrow: 'LOGÍSTICA NACIONAL & EMBALAJE ESTRUCTURAL · WIX CMS',
    thinHeading: 'Política de',
    boldHeading: 'Envíos y Entregas',
    shortLabel: 'Política de Envíos',
    summary:
      'Lineamientos oficiales de preparación, embalaje en caja de madera estructural, tiempos de tránsito, cobertura a los 32 estados de México y protocolo de recepción para vidrios emplomados, láminas de plomo y equipamiento radiológico ARXEM®.',
    seoTitle:
      'Política de Envíos en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    seoDescription:
      'Consulta tiempos de entrega, embalaje en caja de madera estructural, seguro de carga y cobertura en los 32 estados de México de ARXEM Protección contra Rayos X.',
    primaryKeyword: 'política de envíos arxem',
    secondaryKeywords: [
      'envíos vidrio emplomado México',
      'transporte lámina de plomo',
      'cobertura nacional ARXEM'
    ],
    normBadge: 'Cobertura 32 Estados · Caja de Madera Estructural'
  },
  'politica-devoluciones': {
    routeSlug: 'politica-devoluciones',
    collectionId: 'Devoluciones',
    canonicalPath: '/politica-de-devoluciones',
    eyebrow: 'GARANTÍA CLÍNICA & SOPORTE POSTVENTA · WIX CMS',
    thinHeading: 'Política de',
    boldHeading: 'Devoluciones y Garantías',
    shortLabel: 'Devoluciones',
    summary:
      'Condiciones aplicables para cambios, devoluciones, garantías de equivalencia radiológica NOM-229-SSA1-2002, reclamaciones por maniobra de transporte y notas de crédito CFDI 4.0.',
    seoTitle:
      'Política de Devoluciones y Garantías | ARXEM PROTECCIÓN CONTRA RAYOS X',
    seoDescription:
      'Conoce los plazos, requisitos de empaque, excepciones en cortes a medida, garantías de blindaje radiológico y proceso de reembolsos CFDI 4.0 en ARXEM México.',
    primaryKeyword: 'política de devoluciones arxem',
    secondaryKeywords: [
      'garantía vidrio emplomado',
      'devoluciones equipo radiológico',
      'garantía NOM-229-SSA1-2002'
    ],
    normBadge: 'Garantía NOM-229-SSA1-2002 · Respaldo CFDI 4.0'
  },
  'aviso-privacidad': {
    routeSlug: 'aviso-privacidad',
    collectionId: 'Avisodeprivacidad',
    canonicalPath: '/aviso-de-privacidad',
    eyebrow: 'PROTECCIÓN DE DATOS PERSONALES (LFPDPPP) · WIX CMS',
    thinHeading: 'Aviso de',
    boldHeading: 'Privacidad Integral',
    shortLabel: 'Aviso de Privacidad',
    summary:
      'Declaración oficial sobre el tratamiento, resguardo, finalidades comerciales y fiscales (CFDI 4.0) y ejercicio de Derechos ARCO de los datos personales recabados por Distribuidora ARXEM® México.',
    seoTitle:
      'Aviso de Privacidad Integral | ARXEM PROTECCIÓN CONTRA RAYOS X',
    seoDescription:
      'Aviso de Privacidad Integral de Distribuidora ARXEM México conforme a la LFPDPPP: tratamiento de datos personales, facturación CFDI 4.0 y ejercicio de Derechos ARCO.',
    primaryKeyword: 'aviso de privacidad arxem',
    secondaryKeywords: [
      'derechos ARCO ARXEM',
      'protección de datos personales radiología',
      'privacidad Distribuidora ARXEM México'
    ],
    normBadge: 'Cumplimiento LFPDPPP México · Derechos ARCO'
  }
};

export const COLLECTION_TO_ROUTE: Record<
  WixPolicyCollectionId,
  PolicyRouteSlug
> = {
  Politicadeenvios: 'politica-envios',
  Devoluciones: 'politica-devoluciones',
  Avisodeprivacidad: 'aviso-privacidad'
};

export interface RawSeedPolicyRow {
  id: string;
  orden: number;
  numero: string;
  title: string;
  subtitulo: string;
  contenido: string;
  puntosClave: string;
  notaDestacada?: string;
  ultimaActualizacion: string;
  activo: boolean;
}

/**
 * Authoritative initial policy items seeded into Wix CMS collections:
 * - `Politicadeenvios`
 * - `Devoluciones`
 * - `Avisodeprivacidad`
 */
export const INITIAL_POLICY_SEEDS: Record<
  WixPolicyCollectionId,
  RawSeedPolicyRow[]
> = {
  Politicadeenvios: [
    {
      id: 'a1000001-0001-4000-8000-000000000101',
      orden: 1,
      numero: '01',
      title: 'Cobertura Nacional a los 32 Estados de la República Mexicana',
      subtitulo: 'Despacho directo desde Planta Tecámac, Estado de México',
      contenido:
        'En ARXEM® Protección Contra Rayos X realizamos envíos a toda la República Mexicana desde nuestro centro operativo y almacén en Tecámac, Estado de México. Atendemos entregas a hospitales públicos y privados, clínicas, consultorios odontológicos, clínicas veterinarias, laboratorios y obras hospitalarias en las 32 entidades federativas.\n\nDependiendo del peso, fragilidad y dimensiones de cada orden, seleccionamos líneas de carga consolidada especializada (Tresguerras, Castores, Paquetexpress) para cristales emplomados y láminas de plomo, o mensajería exprés (DHL, Estafeta, FedEx) para accesorios e indumentaria radiológica.',
      puntosClave: [
        'Cobertura activa en los 32 estados de México (sujeta a cobertura terrestre por código postal o entrega ocurre en sucursal más cercana).',
        'Entregas locales coordinadas en Ciudad de México y Zona Metropolitana del Valle de México.',
        'Atención a pie de obra, almacén general hospitalario o domicilio fiscal registrado.'
      ].join('\n'),
      notaDestacada:
        'Si tu código postal corresponde a una zona extendida o de difícil acceso para carga pesada, nuestro equipo de logística coordinará contigo la entrega en la oficina Ocurre más cercana antes de embarcar.',
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000102',
      orden: 2,
      numero: '02',
      title: 'Embalaje Especializado en Caja de Madera Estructural',
      subtitulo: 'Protección de grado industrial para cristal PbO y plomo 99.9%',
      contenido:
        'Los materiales de blindaje radiológico poseen alta densidad y requieren ingeniería de empaque dedicada para soportar el traslado carretero sin sufrir microfracturas ni deformaciones.\n\nTodo vidrio emplomado ARXEM® viaja suspendido en espuma amortiguadora de alta densidad dentro de una caja o huacal de madera estructural cerrada y atornillada, debidamente señalizada como material óptico frágil.',
      puntosClave: [
        'Vidrios emplomados (estándar y a medida): caja de madera cerrada a medida con aislamiento interior anti-impacto.',
        'Rollos y láminas de plomo electrolítico 99.9% Pb: núcleo reforzado, flejado industrial y tarima de madera en pedidos por volumen.',
        'Mandiles, collarines, lentes, guantes y chasis: empaque sellado individual libre de dobleces que dañen el polímero emplomado.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000103',
      orden: 3,
      numero: '03',
      title: 'Tiempos de Preparación, Corte y Tránsito',
      subtitulo: 'Despacho ágil en catálogo de línea y fabricación controlada a medida',
      contenido:
        'Los plazos comienzan a contabilizarse en días hábiles (lunes a viernes, excluyendo días festivos oficiales en México) a partir de la confirmación bancaria del pago y la validación de los datos de envío.',
      puntosClave: [
        'Productos estándar en existencia (mandiles, lentes, collarines, medidas estándar en stock): despacho de almacén en 24 a 48 horas hábiles.',
        'Vidrios emplomados cortados a medida personalizada y pedidos de blindaje por volumen: preparación, corte, control de calidad y fabricación de caja de madera en 3 a 7 días hábiles.',
        'Tiempo estimado de tránsito nacional: de 2 a 6 días hábiles adicionales según ciudad destino y modalidad de carga (terrestre consolidada o mensajería).'
      ].join('\n'),
      notaDestacada:
        'Para licitaciones o urgencias de verificación sanitaria COFEPRIS, consulta disponibilidad inmediata de stock con ingeniería directa al 55 1313 5860.',
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000104',
      orden: 4,
      numero: '04',
      title: 'Cálculo de Flete, Maniobras y Rastreo de Guía',
      subtitulo: 'Transparencia en costos por peso real y código postal destino',
      contenido:
        'Debido al elevado peso específico del plomo (11.34 g/cm³) y del cristal de silicato de plomo (> 4.8 g/cm³), las tarifas de envío se calculan conforme al peso bruto total con embalaje de madera, dimensiones exteriores y código postal de entrega.\n\nUna vez documentado el embarque, enviamos automáticamente tu número de guía, nombre de la transportista y enlace de rastreo al correo electrónico y WhatsApp registrados en tu orden.',
      puntosClave: [
        'El flete estándar contempla entrega en planta baja o andén de descarga accesible para unidad de reparto.',
        'Maniobras especiales de elevación a pisos superiores o ingreso a áreas restringidas corren por cuenta del destinatario.',
        'Rastreo continuo con acompañamiento directo de nuestro departamento de logística hasta la recepción final.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000105',
      orden: 5,
      numero: '05',
      title: 'Seguro de Transporte y Cobertura de Carga',
      subtitulo: 'Respaldo durante el traslado carretero nacional',
      contenido:
        'Los envíos de vidrios emplomados y equipos de alto valor pueden viajar con seguro de mercancía contratado ante la línea transportista, sujeto a las condiciones, deducibles y zonas de cobertura vigentes de cada operador logístico.\n\nPara mantener activa cualquier cobertura de transporte es indispensable cumplir estrictamente el protocolo de inspección al momento de recibir el paquete.',
      puntosClave: [
        'Cobertura declarada sobre el valor factura de la mercancía cuando se contrata envío asegurado.',
        'En caso de que el cliente designe su propia fletera o recolecte por cuenta propia, la responsabilidad del traslado se transfiere al momento de entregar la mercancía en nuestra planta.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000106',
      orden: 6,
      numero: '06',
      title: 'Protocolo Obligatorio de Recepción e Inspección Física',
      subtitulo: 'Revisión inmediata frente al operador y reporte en primeras 24 horas',
      contenido:
        'Al recibir cualquier embarque de ARXEM®, el destinatario o personal de almacén/obra deberá inspeccionar físicamente el exterior de la caja de madera, tarima o empaque ANTES de firmar de conformidad el talón o dispositivo de la paquetería.',
      puntosClave: [
        'Si la caja de madera presenta golpes severos, perforaciones, humedad, tablas rotas o sellos violados, anótalo explícitamente en la boleta del operador ("Se recibe con empaque dañado sujeto a revisión") o rechaza la entrega comunicándote al instante con ARXEM®.',
        'Toma fotografías claras y video continuo de la apertura de la caja mostrando la etiqueta de guía pegada.',
        'Cualquier anomalía por transporte debe notificarse dentro de un plazo máximo improrrogable de 24 horas naturales posteriores a la entrega al correo ventas@arxem.mx o WhatsApp 55 1313 5860.'
      ].join('\n'),
      notaDestacada:
        'Firmar de recibido "sin observaciones" libera legalmente a la empresa transportista de reclamaciones posteriores por daño físico en tránsito.',
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a1000001-0001-4000-8000-000000000107',
      orden: 7,
      numero: '07',
      title: 'Recolección Directa en Planta Tecámac',
      subtitulo: 'Entrega sin costo de flete previa confirmación de cita',
      contenido:
        'Ofrecemos la opción de recolección directa en nuestras instalaciones en Tecámac, Estado de México, sin cargo de envío, ideal para constructoras, arquitectos hospitalarios y distribuidores médicos.',
      puntosClave: [
        'Horario de entrega en planta: lunes a viernes de 9:00 a 18:00 hrs previa cita confirmada.',
        'Requisitos para recolección: presentar número de pedido o factura CFDI, identificación oficial vigente de quien recolecta y vehículo adecuado para carga plana o vertical segura.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    }
  ],
  Devoluciones: [
    {
      id: 'a2000002-0002-4000-8000-000000000201',
      orden: 1,
      numero: '01',
      title: 'Compromiso de Calidad y Certificación Radiológica',
      subtitulo: 'Cumplimiento técnico conforme a la NOM-229-SSA1-2002',
      contenido:
        'Todos los productos comercializados por ARXEM® Protección Contra Rayos X pasan por inspección física y dimensional previa a su empaque, garantizando su equivalencia de atenuación en plomo (mm Pb), pureza electrolítica en lámina de plomo (99.9% Pb) y transmisión luminosa en vidrios emplomados para salas de diagnóstico médico, dental, veterinario e industrial.',
      puntosClave: [
        'Respaldo técnico para procesos de blindaje y verificación sanitaria ante COFEPRIS.',
        'Atención directa sin intermediarios con nuestro equipo de ingeniería en México.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000202',
      orden: 2,
      numero: '02',
      title: 'Plazo y Condiciones para Devolución o Cambio en Productos Estándar',
      subtitulo: 'Solicitud dentro de los primeros 7 días naturales tras la entrega',
      contenido:
        'En productos estándar de catálogo (medidas comerciales de línea no personalizadas, accesorios y equipamiento en stock), podrás solicitar cambio de medida/modelo o devolución dentro de los 7 días naturales siguientes a la fecha de recepción registrada por la paquetería.',
      puntosClave: [
        'El artículo debe encontrarse completamente nuevo, sin marcas de instalación, sin residuos de silicón, adhesivos, perforaciones, dobleces ni desgaste.',
        'Debe conservar su empaque original completo (incluyendo caja de madera estructural en vidrios emplomados), etiquetas, manuales y accesorios.',
        'En cambios o devoluciones por motivos atribuibles al comprador (por ejemplo, error al seleccionar talla o medida estándar), los costos de flete asegurado de retorno y reenvío corren por cuenta del cliente.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000203',
      orden: 3,
      numero: '03',
      title: 'Productos No Elegibles para Devolución',
      subtitulo: 'Cortes a medida personalizada e insumos clínicos/fotosensibles',
      contenido:
        'Por la naturaleza técnica, sanitaria e industrial del sector radiológico, no proceden cancelaciones, cambios ni devoluciones (salvo por defecto de fabricación comprobable) en los siguientes casos:',
      puntosClave: [
        'Vidrios emplomados cortados o dimensionados a medidas personalizadas bajo especificaciones del cliente.',
        'Láminas o rollos de plomo seccionados, cortados a tramos especiales o manipulados en obra.',
        'Insumos médicos de uso clínico cuyo sello sanitario haya sido abierto (cánulas, catéteres, geles conductivos, guantes estériles).',
        'Consumibles radiográficos fotosensibles o químicos sujetos a control térmico y lumínico (películas radiográficas, líquidos reveladores y fijadores).',
        'Piezas dañadas por caída en obra, limpieza con solventes abrasivos en cristal PbO o almacenamiento inadecuado.'
      ].join('\n'),
      notaDestacada:
        'Antes de confirmar cualquier corte especial de vidrio emplomado, nuestro equipo valida contigo por escrito las dimensiones exactas del vano y equivalencia en mm Pb.',
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000204',
      orden: 4,
      numero: '04',
      title: 'Garantía por Defecto de Fabricación o Error de Envío',
      subtitulo: 'Reposición sin costo con recolección cubierta por ARXEM®',
      contenido:
        'Todos nuestros equipos y materiales cuentan con garantía contra defectos de fabricación de origen (30 días naturales en accesorios e insumos generales y hasta 12 meses en integridad estructural de blindaje e indumentaria emplomada bajo uso clínico normal, sin maltrato mecánico).\n\nSi recibes un SKU, espesor o medida distinta a la estipulada en tu pedido/factura, ARXEM® absorberá el 100% del costo logístico de recolección y envío de la pieza correcta.',
      puntosClave: [
        'Cubre defectos de manufactura en costuras, cierres, núcleo emplomado homogéneo o burbujas/inclusiones fuera de norma óptica.',
        'No cubre roturas de vidrio posteriores a su recepción conforme, ni fisuras de mandiles ocasionadas por doblarlos en lugar de colgarlos en gancho o soporte porta-mandiles.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000205',
      orden: 5,
      numero: '05',
      title: 'Reclamaciones por Daño Ocurrido en Paquetería',
      subtitulo: 'Reporte documentado dentro de las primeras 24 horas naturales',
      contenido:
        'Cuando una orden con envío asegurado sufra daño atribuible a maniobra de la transportista, es requisito indispensable reportarlo dentro de las primeras 24 horas naturales posteriores a la recepción.',
      puntosClave: [
        'Enviar evidencia fotográfica del exterior de la caja de madera cerrada, etiqueta de guía legible, empaque interior y detalle del daño.',
        'Adjuntar copia de la boleta de entrega donde se asentó la observación de daño frente al operador.',
        'Con esta documentación activamos de inmediato el expediente de seguro y reposición prioritaria.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000206',
      orden: 6,
      numero: '06',
      title: 'Procedimiento Paso a Paso para Solicitar Devolución o Garantía',
      subtitulo: 'Dictamen técnico en 24 a 48 horas hábiles',
      contenido:
        'Para iniciar cualquier trámite de cambio, devolución o garantía, sigue estos cuatro pasos con atención directa de ingeniería:',
      puntosClave: [
        'Paso 1 · Solicitud: Escribe a ventas@arxem.mx o al WhatsApp 55 1313 5860 indicando número de orden o folio de factura CFDI, motivo detallado y fotografías/video del producto y su empaque.',
        'Paso 2 · Evaluación Técnica: Nuestro departamento de calidad emitirá respuesta y folio de autorización de retorno (RMA) en un plazo de 24 a 48 horas hábiles.',
        'Paso 3 · Envío Protegido: Embala la pieza exactamente en su caja de madera o empaque original protegido y envíala a la dirección de planta indicada en tu autorización RMA (no se reciben paquetes sin folio RMA previo).',
        'Paso 4 · Inspección en Planta: Al arribar el producto, verificamos su estado físico en un máximo de 48 horas hábiles para liberar el cambio, nota de crédito o reembolso.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a2000002-0002-4000-8000-000000000207',
      orden: 7,
      numero: '07',
      title: 'Reembolsos y Notas de Crédito Fiscales (CFDI 4.0)',
      subtitulo: 'Procesamiento transparente en 5 a 10 días hábiles',
      contenido:
        'Una vez aprobada la inspección física del producto devuelto en nuestra planta, el reembolso o saldo a favor se ejecuta conforme al método de pago utilizado originalmente.',
      puntosClave: [
        'Pagos con tarjeta de crédito/débito o pasarela en línea: reverso al mismo medio de pago en 5 a 10 días hábiles (el reflejo final depende del banco emisor).',
        'Pagos por transferencia SPEI o depósito bancario: devolución vía transferencia electrónica a cuenta a nombre del mismo titular fiscal de la compra.',
        'Si la compra ya fue facturada, ARXEM® emitirá el CFDI 4.0 de Egresos (Nota de Crédito) correspondiente conforme a las disposiciones vigentes del SAT.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    }
  ],
  Avisodeprivacidad: [
    {
      id: 'a3000003-0003-4000-8000-000000000301',
      orden: 1,
      numero: '01',
      title: 'Identidad y Domicilio del Responsable',
      subtitulo: 'Cumplimiento de la LFPDPPP en los Estados Unidos Mexicanos',
      contenido:
        'Distribuidora ARXEM® México — Protección Contra Rayos X (en adelante "ARXEM®"), con domicilio operativo en Tecámac, Estado de México, México, portal oficial https://www.arxem.mx, correo electrónico de contacto ventas@arxem.mx y línea directa 55 1313 5860, es el responsable del uso, tratamiento y protección de sus datos personales, en estricto apego a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP), su Reglamento y los Lineamientos del Aviso de Privacidad vigentes en México.',
      puntosClave: [
        'Responsable del tratamiento: Distribuidora ARXEM® México.',
        'Canal oficial de privacidad y Derechos ARCO: ventas@arxem.mx · Tel. 55 1313 5860.',
        'Ubicación operativa: Tecámac, Estado de México, México.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000302',
      orden: 2,
      numero: '02',
      title: 'Datos Personales que Recabamos',
      subtitulo: 'Información comercial, logística, técnica y de facturación CFDI 4.0',
      contenido:
        'Para llevar a cabo las finalidades descritas en el presente Aviso de Privacidad, recabamos datos personales de forma directa cuando usted utiliza nuestras calculadoras 3D de vidrio emplomado y lámina de plomo, crea una cuenta en nuestro portal, inicia sesión mediante Google o Facebook, realiza una compra en línea o nos contacta vía WhatsApp, chat web, correo o teléfono.',
      puntosClave: [
        'Datos de identificación y contacto: nombre completo, nombre comercial de clínica/hospital/constructora, puesto o especialidad, correo electrónico y teléfono fijo o móvil (WhatsApp).',
        'Datos de entrega y logística: calle, número, colonia, código postal, ciudad, municipio, estado y referencias de recepción en obra o almacén.',
        'Datos fiscales de facturación: Registro Federal de Contribuyentes (RFC), razón o denominación social, régimen fiscal, domicilio fiscal y uso de CFDI 4.0.',
        'Datos técnicos de proyecto: dimensiones de vanos, perímetros de salas de rayos X y requerimientos de equivalencia en plomo.',
        'ARXEM® NO solicita ni recaba datos personales sensibles (como expedientes clínicos o información de salud de pacientes).'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000303',
      orden: 3,
      numero: '03',
      title: 'Seguridad en Pagos Electrónicos y Datos Financieros',
      subtitulo: 'Procesamiento cifrado sin almacenamiento de tarjetas en servidores propios',
      contenido:
        'Las compras en línea realizadas a través de nuestra tienda oficial y su flujo de pago seguro (checkout.arxem.mx) son procesadas mediante infraestructuras certificadas bajo el estándar internacional PCI-DSS.\n\nARXEM® no almacena números completos de tarjetas de crédito o débito, fechas de vencimiento ni códigos de seguridad (CVV/CVC) en bases de datos propias.',
      puntosClave: [
        'Conexión cifrada de extremo a extremo mediante protocolo HTTPS / TLS.',
        'Autenticación de clientes mediante protocolo estándar OAuth 2.0 con PKCE para inicio de sesión seguro con Google y Facebook.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000304',
      orden: 4,
      numero: '04',
      title: 'Finalidades Primarias del Tratamiento',
      subtitulo: 'Necesarias para la cotización, venta, envío y facturación',
      contenido:
        'Los datos personales recabados serán utilizados para las siguientes finalidades primarias e indispensables para la relación jurídica y comercial con usted:',
      puntosClave: [
        'Elaborar cotizaciones técnicas personalizadas de vidrios emplomados, láminas de plomo, mandiles y equipamiento radiológico.',
        'Procesar, confirmar, embalar y enviar sus pedidos a cualquier estado de la República Mexicana, así como compartirle guías de rastreo.',
        'Emitir y enviar comprobantes fiscales digitales por internet (CFDI 4.0) y complementos de pago ante el SAT.',
        'Crear y administrar su cuenta de usuario en arxem.mx/cuenta para consultar su historial de cotizaciones y precargar sus datos de proyecto.',
        'Atender garantías, devoluciones, asesoría de cumplimiento NOM-229-SSA1-2002 y soporte técnico postventa.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000305',
      orden: 5,
      numero: '05',
      title: 'Finalidades Secundarias y Oposición a Comunicaciones Comerciales',
      subtitulo: 'Envío de catálogos técnicos y seguimiento de proyectos',
      contenido:
        'De manera adicional, podremos utilizar su información de contacto para finalidades secundarias que nos permiten brindarle una mejor atención comercial, tales como enviarle nuestro catálogo digital actualizado en PDF, novedades de equipamiento radiológico, promociones institucionales y encuestas de satisfacción.\n\nSi usted no desea que sus datos personales sean tratados para estas finalidades secundarias, puede manifestarlo en cualquier momento enviando un correo a ventas@arxem.mx con el asunto "Baja de comunicaciones comerciales", sin que ello afecte sus pedidos o garantías vigentes.',
      puntosClave: [
        'La negativa para el uso de sus datos con fines secundarios o mercadotécnicos no será motivo para negarle nuestros productos o servicios.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000306',
      orden: 6,
      numero: '06',
      title: 'Transferencia de Datos Personales',
      subtitulo: 'Cero venta de bases de datos a terceros',
      contenido:
        'ARXEM® no vende, renta ni comercializa datos personales a terceros. Sus datos únicamente podrán ser compartidos dentro o fuera del país con los siguientes destinatarios estrictamente necesarios para cumplir con las finalidades primarias contratadas:',
      puntosClave: [
        'Empresas de paquetería, mensajería y transporte de carga consolidada: exclusivamente nombre, domicilio destino y teléfono de contacto para concretar la entrega física de su pedido.',
        'Proveedores de infraestructura tecnológica de comercio electrónico, CRM y pasarelas de pago (Wix Headless / Supabase): bajo acuerdos de confidencialidad y seguridad de datos.',
        'Servicio de Administración Tributaria (SAT) y Proveedores Autorizados de Certificación (PAC): para el timbrado legal de facturas electrónicas CFDI 4.0.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000307',
      orden: 7,
      numero: '07',
      title: 'Ejercicio de Derechos ARCO y Revocación del Consentimiento',
      subtitulo: 'Acceso, Rectificación, Cancelación y Oposición gratuitos',
      contenido:
        'Usted tiene derecho a conocer qué datos personales tenemos de usted, para qué los utilizamos y las condiciones del uso que les damos (Acceso). Asimismo, es su derecho solicitar la corrección de su información personal en caso de que esté desactualizada, sea inexacta o incompleta (Rectificación); que la eliminemos de nuestros registros cuando considere que no está siendo utilizada adecuadamente (Cancelación); así como oponerse al uso de sus datos personales para fines específicos (Oposición), o revocar el consentimiento otorgado.',
      puntosClave: [
        'Medio de solicitud: enviar un escrito libre al correo electrónico ventas@arxem.mx.',
        'Información requerida: nombre completo del titular, documento que acredite su identidad (o representación legal), descripción clara y precisa de los datos respecto de los que busca ejercer algún Derecho ARCO y correo electrónico para recibir respuesta.',
        'Plazo de respuesta: ARXEM® comunicará la determinación adoptada en un plazo máximo de 20 días hábiles contados desde la recepción de la solicitud, y de resultar procedente se hará efectiva dentro de los 15 días hábiles siguientes.'
      ].join('\n'),
      notaDestacada:
        'También puede actualizar directamente sus datos de perfil y facturación en cualquier momento ingresando a su cuenta en https://www.arxem.mx/cuenta.',
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    },
    {
      id: 'a3000003-0003-4000-8000-000000000308',
      orden: 8,
      numero: '08',
      title: 'Uso de Cookies y Modificaciones al Aviso de Privacidad',
      subtitulo: 'Transparencia tecnológica y actualizaciones publicadas en este portal',
      contenido:
        'En nuestro sitio web utilizamos cookies técnicas, almacenamiento local de sesión (para conservar su carrito de compras, moneda MXN/USD, preferencias de accesibilidad visual y sesión de usuario) y herramientas de analítica digital (como Google Analytics / Meta Pixel) que nos permiten medir el desempeño de nuestras páginas.\n\nUsted puede deshabilitar o borrar las cookies no esenciales en cualquier momento desde la configuración de privacidad de su navegador web.',
      puntosClave: [
        'Cualquier modificación o actualización al presente Aviso de Privacidad derivada de nuevos requerimientos legales o mejoras operativas se publicará de manera inmediata y permanente en https://www.arxem.mx/aviso-de-privacidad.'
      ].join('\n'),
      ultimaActualizacion: 'Diciembre 2026',
      activo: true
    }
  ]
};

interface WixRichNode {
  type?: string;
  nodes?: WixRichNode[];
  textData?: { text?: string };
}

function extractRichTextNodes(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as WixRichNode;
  if (typeof n.textData?.text === 'string') {
    return n.textData.text;
  }
  if (!Array.isArray(n.nodes) || n.nodes.length === 0) return '';

  const parts = n.nodes.map((child) => extractRichTextNodes(child)).filter(Boolean);
  const blockTypes = new Set([
    'PARAGRAPH',
    'HEADING',
    'LIST_ITEM',
    'BULLETED_LIST',
    'ORDERED_LIST',
    'BLOCKQUOTE'
  ]);
  const sep = n.type && blockTypes.has(n.type.toUpperCase()) ? '\n\n' : '';
  return parts.join(sep || '');
}

function stringifyAnyFieldValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : '';
  if (typeof raw === 'boolean') return raw ? 'Sí' : 'No';
  if (Array.isArray(raw)) {
    return raw
      .map((item) => stringifyAnyFieldValue(item))
      .filter(Boolean)
      .join('\n');
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.nodes)) {
      return extractRichTextNodes(obj).trim();
    }
    if (typeof obj.url === 'string') return obj.url.trim();
    if (typeof obj.text === 'string') return obj.text.trim();
    try {
      return JSON.stringify(raw);
    } catch {
      return '';
    }
  }
  return String(raw).trim();
}

function parseBulletLines(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((v) => stringifyAnyFieldValue(v).replace(/^[•\-*]\s*/, '').trim())
      .filter(Boolean);
  }
  const text = stringifyAnyFieldValue(raw);
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
}

function humanizeFieldKey(
  key: string,
  fieldLabels?: Record<string, string>
): string {
  if (fieldLabels?.[key]) return fieldLabels[key];
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

function formatSpanishDate(isoStr: string | undefined): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleDateString('es-MX', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return isoStr.split('T')[0] || '';
  }
}

const SYSTEM_AND_IGNORED_KEYS = new Set([
  '_id',
  'id',
  '_owner',
  '_createdDate',
  '_updatedDate',
  'activo',
  'visible',
  'enabled'
]);

export interface RawWixDataItem {
  id?: string;
  _createdDate?: { $date?: string } | string;
  _updatedDate?: { $date?: string } | string;
  data?: Record<string, unknown>;
}

function resolveIsoTimestamp(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null) {
    const maybeDate = (val as { $date?: string }).$date;
    if (typeof maybeDate === 'string') return maybeDate;
  }
  return '';
}

/**
 * Dynamically maps ANY set of Wix Data items from `Politicadeenvios`,
 * `Devoluciones`, or `Avisodeprivacidad` — preserving standard structured fields
 * AND automatically capturing any custom/extra columns added in Wix CMS.
 */
export function normalizeWixPolicyItems(
  rawItems: RawWixDataItem[],
  fieldLabels?: Record<string, string>
): { sections: PolicySectionItem[]; latestUpdatedLabel: string } {
  const mapped: Array<PolicySectionItem & { _createdSort: number }> = [];
  let newestEpoch = 0;
  let explicitLatestLabel = '';

  for (let idx = 0; idx < rawItems.length; idx++) {
    const wrapper = rawItems[idx];
    const data = wrapper?.data ?? (wrapper as unknown as Record<string, unknown>);
    if (!data || typeof data !== 'object') continue;

    // Respect boolean visibility toggle if explicitly set to false in Wix CMS
    if (
      data.activo === false ||
      data.visible === false ||
      data.enabled === false
    ) {
      continue;
    }

    const consumedKeys = new Set<string>(SYSTEM_AND_IGNORED_KEYS);
    const pickFirst = (candidates: string[]): unknown => {
      for (const k of candidates) {
        if (k in data && data[k] !== undefined && data[k] !== null && data[k] !== '') {
          consumedKeys.add(k);
          return data[k];
        }
      }
      for (const k of candidates) consumedKeys.add(k);
      return undefined;
    };

    const rawOrden = pickFirst([
      'orden',
      'order',
      'posicion',
      'position',
      'prioridad',
      'index'
    ]);
    const parsedOrden =
      typeof rawOrden === 'number'
        ? rawOrden
        : typeof rawOrden === 'string' && rawOrden.trim() !== ''
          ? Number(rawOrden)
          : NaN;

    const rawNumero = stringifyAnyFieldValue(
      pickFirst(['numero', 'codigo', 'code', 'num', 'clausula'])
    );
    const rawTitle = stringifyAnyFieldValue(
      pickFirst([
        'title',
        'titulo',
        'encabezado',
        'heading',
        'nombre',
        'seccion'
      ])
    );
    const rawSubtitulo = stringifyAnyFieldValue(
      pickFirst(['subtitulo', 'subtitle', 'resumen', 'extracto', 'categoria'])
    );
    const rawContenido = stringifyAnyFieldValue(
      pickFirst([
        'contenido',
        'content',
        'descripcion',
        'description',
        'texto',
        'text',
        'cuerpo',
        'body',
        'detalle',
        'politica',
        'richContent'
      ])
    );
    const bullets = parseBulletLines(
      pickFirst([
        'puntosClave',
        'puntos',
        'bullets',
        'lista',
        'items',
        'requisitos'
      ])
    );
    const notaDestacada = stringifyAnyFieldValue(
      pickFirst([
        'notaDestacada',
        'nota',
        'aviso',
        'importante',
        'highlight',
        'observacion'
      ])
    );
    const ultimaActualizacion = stringifyAnyFieldValue(
      pickFirst([
        'ultimaActualizacion',
        'fechaActualizacion',
        'actualizacion',
        'vigencia'
      ])
    );

    const updatedIso =
      resolveIsoTimestamp(data._updatedDate) ||
      resolveIsoTimestamp(wrapper._updatedDate) ||
      resolveIsoTimestamp(data._createdDate) ||
      resolveIsoTimestamp(wrapper._createdDate);

    if (updatedIso) {
      const ts = Date.parse(updatedIso);
      if (!Number.isNaN(ts) && ts > newestEpoch) {
        newestEpoch = ts;
      }
    }
    if (!explicitLatestLabel && ultimaActualizacion) {
      explicitLatestLabel = ultimaActualizacion;
    }

    const createdIso =
      resolveIsoTimestamp(data._createdDate) ||
      resolveIsoTimestamp(wrapper._createdDate);
    const createdEpoch = createdIso ? Date.parse(createdIso) || idx : idx;

    // Capture ANY custom/extra columns added by an editor in Wix CMS!
    const extraFields: PolicyExtraField[] = [];
    for (const [key, val] of Object.entries(data)) {
      if (consumedKeys.has(key)) continue;
      if (key.startsWith('_') || key.startsWith('link-')) continue;
      const formatted = stringifyAnyFieldValue(val);
      if (!formatted) continue;
      extraFields.push({
        key,
        label: humanizeFieldKey(key, fieldLabels),
        value: formatted
      });
    }

    // Skip completely blank rows
    if (
      !rawTitle &&
      !rawContenido &&
      bullets.length === 0 &&
      extraFields.length === 0
    ) {
      continue;
    }

    mapped.push({
      id:
        wrapper.id ||
        (typeof data._id === 'string' ? data._id : `sec-${idx + 1}`),
      orden: Number.isFinite(parsedOrden) ? parsedOrden : 1000 + idx,
      numero: rawNumero,
      title: rawTitle || `Apartado ${idx + 1}`,
      subtitulo: rawSubtitulo || undefined,
      contenido: rawContenido,
      bullets,
      notaDestacada: notaDestacada || undefined,
      ultimaActualizacion: ultimaActualizacion || undefined,
      updatedAtIso: updatedIso || undefined,
      extraFields,
      _createdSort: createdEpoch
    });
  }

  mapped.sort((a, b) => {
    if (a.orden !== b.orden) return a.orden - b.orden;
    return a._createdSort - b._createdSort;
  });

  const sections: PolicySectionItem[] = mapped.map(
    ({ _createdSort: _unused, ...item }, i) => ({
      ...item,
      numero: item.numero || String(i + 1).padStart(2, '0')
    })
  );

  const dynamicDateLabel = newestEpoch
    ? formatSpanishDate(new Date(newestEpoch).toISOString())
    : '';

  return {
    sections,
    latestUpdatedLabel:
      dynamicDateLabel || explicitLatestLabel || 'Diciembre 2026'
  };
}

export function buildFallbackPolicyDocument(
  routeSlug: PolicyRouteSlug
): ResolvedPolicyDocument {
  const meta = POLICY_META_BY_ROUTE[routeSlug];
  const seedRows = INITIAL_POLICY_SEEDS[meta.collectionId];
  const { sections, latestUpdatedLabel } = normalizeWixPolicyItems(
    seedRows.map((row) => ({
      id: row.id,
      data: { ...row }
    }))
  );
  return {
    meta,
    sections,
    source: 'fallback_seed',
    lastUpdatedLabel: latestUpdatedLabel,
    totalCmsItems: sections.length
  };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 5500
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, status: res.status, data: null };
    }
    const json = (await res.json()) as T;
    return { ok: res.ok, status: res.status, data: json };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

const schemaEnsuredMemoryCache = new Set<string>();

/**
 * Ensures the clean Spanish columns exist on a Wix CMS policy collection when
 * an administrative `WIX_API_KEY` is provided.
 */
export async function ensureWixPolicyCollectionSchema(opts: {
  collectionId: WixPolicyCollectionId;
  apiKey: string;
  siteId?: string;
}): Promise<{ addedFields: string[] }> {
  const { collectionId, apiKey, siteId = DEFAULT_WIX_SITE_ID } = opts;
  const addedFields: string[] = [];
  if (!apiKey) return { addedFields };
  if (schemaEnsuredMemoryCache.has(collectionId)) return { addedFields };

  const headers = {
    'Content-Type': 'application/json',
    Authorization: apiKey,
    'wix-site-id': siteId
  };

  const colRes = await fetchJsonWithTimeout<{
    collection?: {
      revision?: string;
      fields?: Array<{ key?: string; displayName?: string }>;
    };
  }>(
    `https://www.wixapis.com/wix-data/v2/collections/${encodeURIComponent(
      collectionId
    )}`,
    { method: 'GET', headers },
    4500
  );

  if (!colRes.ok || !colRes.data?.collection) {
    return { addedFields };
  }

  let currentRevision = colRes.data.collection.revision || '1';
  const existingKeys = new Set(
    (colRes.data.collection.fields || [])
      .map((f) => f.key || '')
      .filter(Boolean)
  );

  for (const spec of POLICY_CMS_FIELD_SPECS) {
    if (existingKeys.has(spec.key)) continue;
    const createRes = await fetchJsonWithTimeout<{
      collection?: { revision?: string };
    }>(
      'https://www.wixapis.com/wix-data/v2/collections/create-field',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          dataCollectionId: collectionId,
          field: {
            key: spec.key,
            displayName: spec.displayName,
            type: spec.type
          },
          revision: currentRevision
        })
      },
      4500
    );

    if (createRes.ok) {
      addedFields.push(spec.key);
      if (createRes.data?.collection?.revision) {
        currentRevision = createRes.data.collection.revision;
      }
    }
  }

  schemaEnsuredMemoryCache.add(collectionId);
  return { addedFields };
}

/**
 * Queries all items (and optional field labels) directly from a Wix CMS policy
 * collection, optionally auto-seeding the initial ARXEM policy rows if the
 * collection is empty.
 */
export async function queryAndSyncWixPolicyCollection(opts: {
  collectionId: WixPolicyCollectionId;
  apiKey?: string;
  siteId?: string;
  clientId?: string;
  seedIfEmpty?: boolean;
  forceReseed?: boolean;
}): Promise<ResolvedPolicyDocument> {
  const {
    collectionId,
    apiKey = '',
    siteId = DEFAULT_WIX_SITE_ID,
    clientId = DEFAULT_WIX_CLIENT_ID,
    seedIfEmpty = true,
    forceReseed = false
  } = opts;

  const routeSlug = COLLECTION_TO_ROUTE[collectionId];
  const meta = POLICY_META_BY_ROUTE[routeSlug];

  let authHeaders: Record<string, string> | null = null;
  if (apiKey) {
    authHeaders = {
      'Content-Type': 'application/json',
      Authorization: apiKey,
      'wix-site-id': siteId
    };
  } else {
    const visitorToken = await getWixAnonymousToken(clientId);
    if (visitorToken) {
      authHeaders = {
        'Content-Type': 'application/json',
        Authorization: visitorToken
      };
    }
  }

  if (!authHeaders) {
    return buildFallbackPolicyDocument(routeSlug);
  }

  if (apiKey) {
    await ensureWixPolicyCollectionSchema({ collectionId, apiKey, siteId });
  }

  // Fetch collection metadata in parallel with items so custom column displayNames work automatically
  const [colMetaRes, queryRes] = await Promise.all([
    fetchJsonWithTimeout<{
      collection?: {
        fields?: Array<{ key?: string; displayName?: string }>;
      };
    }>(
      `https://www.wixapis.com/wix-data/v2/collections/${encodeURIComponent(
        collectionId
      )}`,
      { method: 'GET', headers: authHeaders },
      4500
    ),
    fetchJsonWithTimeout<{
      dataItems?: RawWixDataItem[];
    }>(
      'https://www.wixapis.com/wix-data/v2/items/query',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          dataCollectionId: collectionId,
          query: { paging: { limit: 100, offset: 0 } },
          consistentRead: true
        })
      },
      5500
    )
  ]);

  const fieldLabels: Record<string, string> = {};
  for (const f of colMetaRes.data?.collection?.fields || []) {
    if (f.key && f.displayName) {
      fieldLabels[f.key] = f.displayName;
    }
  }

  let items = queryRes.data?.dataItems ?? [];
  let wasSeeded = false;

  if ((items.length === 0 && seedIfEmpty) || forceReseed) {
    if (apiKey) {
      await ensureWixPolicyCollectionSchema({ collectionId, apiKey, siteId });
    }

    const seedRows = INITIAL_POLICY_SEEDS[collectionId];
    const savedItems: RawWixDataItem[] = [];

    for (const row of seedRows) {
      const saveEndpoint = forceReseed
        ? 'https://www.wixapis.com/wix-data/v2/items/save'
        : 'https://www.wixapis.com/wix-data/v2/items';

      const res = await fetchJsonWithTimeout<{
        dataItem?: RawWixDataItem;
      }>(
        saveEndpoint,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            dataCollectionId: collectionId,
            dataItem: {
              id: row.id,
              data: {
                orden: row.orden,
                numero: row.numero,
                title: row.title,
                subtitulo: row.subtitulo,
                contenido: row.contenido,
                puntosClave: row.puntosClave,
                ...(row.notaDestacada
                  ? { notaDestacada: row.notaDestacada }
                  : {}),
                ultimaActualizacion: row.ultimaActualizacion,
                activo: row.activo
              }
            }
          })
        },
        5500
      );

      if (res.ok && res.data?.dataItem) {
        savedItems.push(res.data.dataItem);
      }
    }

    if (savedItems.length > 0) {
      items = savedItems;
      wasSeeded = true;
    }
  }

  if (items.length === 0) {
    return buildFallbackPolicyDocument(routeSlug);
  }

  const { sections, latestUpdatedLabel } = normalizeWixPolicyItems(
    items,
    fieldLabels
  );

  if (sections.length === 0) {
    return buildFallbackPolicyDocument(routeSlug);
  }

  return {
    meta,
    sections,
    source: wasSeeded ? 'wix_cms_seeded' : 'wix_cms_live',
    lastUpdatedLabel: latestUpdatedLabel,
    totalCmsItems: items.length
  };
}

/**
 * Browser client fetcher: hits `/api/policies` first (which has `WIX_API_KEY`
 * for schema management + consistent reads), and falls back seamlessly to
 * direct Wix Headless Data v2 query in local Vite dev.
 */
export async function fetchPolicyForClient(
  routeSlug: PolicyRouteSlug
): Promise<ResolvedPolicyDocument> {
  const meta = POLICY_META_BY_ROUTE[routeSlug];

  if (typeof window !== 'undefined') {
    const apiRes = await fetchJsonWithTimeout<{
      ok?: boolean;
      policy?: ResolvedPolicyDocument;
    }>(
      `/api/policies?collection=${encodeURIComponent(
        meta.collectionId
      )}&t=${Date.now()}`,
      { method: 'GET' },
      6500
    );

    if (
      apiRes.ok &&
      apiRes.data?.ok &&
      apiRes.data.policy &&
      Array.isArray(apiRes.data.policy.sections) &&
      apiRes.data.policy.sections.length > 0
    ) {
      return apiRes.data.policy;
    }
  }

  return queryAndSyncWixPolicyCollection({
    collectionId: meta.collectionId,
    seedIfEmpty: true
  });
}
