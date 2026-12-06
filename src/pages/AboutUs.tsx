import { Link } from 'react-router-dom'
import Header from '../components/layout/Header'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { BagIcon, CheckIcon, FacebookIcon, InstagramIcon, LocationIcon, WhatsappIcon } from '../components/icons'

/** Plain static content, same pattern as PrivacyPolicy.tsx — linked from the
 * footer so there's a real indexable "quiénes somos" page for Google to
 * point to (today the only public pages are the catalog, the cotizador and
 * the aviso de privacidad). Kept short and icon-led on purpose — a wall of
 * text here just doesn't get read. */
export default function AboutUs() {
  const address = import.meta.env.VITE_STORE_ADDRESS || 'Casuarina 120 B, Circunvalación Nte., 20020 Aguascalientes, Ags.'
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined
  const instagram = import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/andary_shop_ags/'
  const facebook = import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com/profile.php?id=61562862076269'

  useDocumentMeta({
    title: 'Nosotros',
    description:
      'Conoce ANDARY SHOP: tienda de ropa urbana streetwear en Aguascalientes especializada en ventas de mayoreo y menudeo, con tienda física y envíos a todo México.',
    path: '/nosotros',
  })

  return (
    <div className="page page--detail">
      <Header variant="detail" />
      <div className="legal-page">
        <h1>Nosotros</h1>
        <p>
          ANDARY SHOP es una tienda de ropa urbana streetwear en Aguascalientes — playeras, sudaderas y más, en{' '}
          <strong>mayoreo</strong> y menudeo, con tienda física y envíos a todo México.
        </p>

        <h2>Cómo compramos</h2>
        <div className="about-steps">
          <div className="about-steps__item">
            <span className="about-steps__icon">
              <BagIcon />
            </span>
            <p>Arma tu pedido en el catálogo</p>
          </div>
          <div className="about-steps__item">
            <span className="about-steps__icon">
              <WhatsappIcon />
            </span>
            <p>Confírmalo por WhatsApp</p>
          </div>
          <div className="about-steps__item">
            <span className="about-steps__icon">
              <CheckIcon />
            </span>
            <p>Dale seguimiento con tu link</p>
          </div>
        </div>
        <Link to="/preguntas-frecuentes" className="btn btn--white btn--block">
          Ver preguntas frecuentes
        </Link>

        <h2>Encuéntranos</h2>
        <p className="site-footer__row">
          <LocationIcon />
          {address}
        </p>
        <div className="site-footer__socials">
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
              <WhatsappIcon />
            </a>
          )}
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
