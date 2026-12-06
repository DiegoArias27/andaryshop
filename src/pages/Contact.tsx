import Header from '../components/layout/Header'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { FacebookIcon, InstagramIcon, LocationIcon, WhatsappIcon } from '../components/icons'

/** Plain static content, same pattern as PrivacyPolicy.tsx/AboutUs.tsx — the
 * footer already has this same contact info, but it wasn't reachable from
 * its own indexable URL before this page existed. */
export default function Contact() {
  const address = import.meta.env.VITE_STORE_ADDRESS || 'Casuarina 120 B, Circunvalación Nte., 20020 Aguascalientes, Ags.'
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined
  const instagram = import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/andary_shop_ags/'
  const facebook = import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com/profile.php?id=61562862076269'
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

  useDocumentMeta({
    title: 'Contacto',
    description: 'Contacta a ANDARY SHOP por WhatsApp, visita nuestra tienda en Aguascalientes o síguenos en redes.',
    path: '/contacto',
  })

  return (
    <div className="page page--detail">
      <Header variant="detail" />
      <div className="legal-page">
        <h1>Contacto</h1>
        <p>¿Tienes dudas sobre una prenda, tallas o un pedido? Escríbenos, te respondemos directo por WhatsApp.</p>

        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hola! Tengo una pregunta.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--whatsapp btn--block"
          >
            <WhatsappIcon /> ESCRÍBENOS POR WHATSAPP
          </a>
        )}

        <h2>Tienda física</h2>
        <p className="site-footer__row">
          <LocationIcon />
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
            {address}
          </a>
        </p>

        <h2>Síguenos</h2>
        <div className="site-footer__socials">
          <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
            <InstagramIcon />
          </a>
          <a href={facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
            <FacebookIcon />
          </a>
        </div>
      </div>
    </div>
  )
}
