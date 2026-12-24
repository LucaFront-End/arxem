import React from 'react';
import StickerSlapFooter from '@/components/ui/sticker-slap-footer';
import { ActiveRoute } from './Navbar';
import { StorePillar, SectorSlug } from '../data/catalogData';
import { openWhatsAppWithQuote } from '../data/taxonomyData';

interface FooterProps {
  onNavigate: (
    route: ActiveRoute,
    options?: {
      pillar?: StorePillar;
      category?: string;
      subcategory?: string;
      sector?: SectorSlug;
      citySlug?: string;
      tiendaSlug?: string;
      vidrioSlug?: string;
      laminaSlug?: string;
    }
  ) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <StickerSlapFooter
      wordmark="arxem"
      wordmarkVariant="formal"
      navLabel="Catálogo Clínico"
      onNavClick={() => onNavigate('tienda', { pillar: 'catalogo-general' })}
      onHomeClick={() => onNavigate('home')}
      chatLabel="WhatsApp Ingeniería Directa"
      onChatClick={() =>
        openWhatsAppWithQuote(
          'Hola ARXEM, busco atención directa para cotizar vidrio emplomado / blindaje radiológico.'
        )
      }
      jobsLabel="01 // SOLUCIONES & TIENDA"
      jobs={[
        {
          title: 'Soluciones por Industria (5 Sectores)',
          onClick: () => onNavigate('industrias'),
        },
        {
          title: 'Vidrios Emplomados a Medida',
          onClick: () => onNavigate('vidrio-personalizado'),
        },
        {
          title: 'Blindaje en Lámina de Plomo',
          onClick: () => onNavigate('blindaje-personalizado'),
        },
        {
          title: 'Zonas y Cobertura en México',
          onClick: () => onNavigate('zonas'),
        },
        {
          title: 'Catálogo General & Equipos',
          onClick: () => onNavigate('tienda', { pillar: 'catalogo-general' }),
        },
        {
          title: 'Nosotros (+14 Años en México)',
          onClick: () => onNavigate('nosotros'),
        },
        {
          title: 'Descargar Catálogo Digital (PDF)',
          onClick: () =>
            window.dispatchEvent(new CustomEvent('arxem-open-catalog-popup')),
        },
      ]}
      officeLabel="02 // PLANTA & LOGÍSTICA"
      address={[
        'Tecámac, Estado de México',
        'Envíos en Caja de Madera a 32 Estados',
        'Lun – Vie · 9:00 a 18:00 hrs',
      ]}
      mapLabel="Cobertura Nacional Garantizada"
      onMapClick={() => onNavigate('zonas')}
      contactLabel="03 // CONTACTO DIRECTO"
      email="ventas@arxem.mx"
      copiedLabel="¡Correo copiado al portapapeles! ✓"
      note="*Atención directa sin conmutador: 55 1313 5860 · Facturación CFDI 4.0 inmediata."
      legalLabel="04 // POLÍTICAS & PRIVACIDAD"
      legalLinks={[
        {
          title: 'Política de Envíos',
          href: '/politica-de-envios',
          onClick: () => onNavigate('politica-envios'),
        },
        {
          title: 'Devoluciones y Garantías',
          href: '/politica-de-devoluciones',
          onClick: () => onNavigate('politica-devoluciones'),
        },
        {
          title: 'Aviso de Privacidad',
          href: '/aviso-de-privacidad',
          onClick: () => onNavigate('aviso-privacidad'),
        },
      ]}
      stickers={['nom', 'pb', 'glass', 'logistics']}
      credits={[
        { role: 'Normativa Oficial', name: 'NOM-229-SSA1-2002 · COFEPRIS' },
        { role: 'Facturación Fiscal', name: 'CFDI 4.0 · Distribuidora ARXEM® México' },
        { role: 'Embalaje Nacional', name: 'Caja de Madera Estructural · 32 Estados' },
        { role: 'Teléfono Directo', name: '55 1313 5860' },
      ]}
    />
  );
};
