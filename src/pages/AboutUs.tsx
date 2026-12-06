import Header from '../components/layout/Header'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

/** Plain static content, same pattern as PrivacyPolicy.tsx — linked from the
 * footer so there's a real indexable "quiénes somos" page for Google to
 * point to (today the only public pages are the catalog, the cotizador and
 * the aviso de privacidad). */
export default function AboutUs() {
  const address = import.meta.env.VITE_STORE_ADDRESS || 'Casuarina 120 B, Circunvalación Nte., 20020 Aguascalientes, Ags.'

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
          ANDARY SHOP es una tienda de ropa urbana streetwear en Aguascalientes: playeras, sudaderas y más, pensada
          para quien busca piezas con actitud y buena calidad a buen precio.
        </p>
        <p>
          Somos especialmente una tienda de <strong>mayoreo</strong> — manejamos precios especiales por volumen para
          quien compra varias piezas, además de la venta normal al menudeo.
        </p>

        <h2>Cómo compramos</h2>
        <p>
          Puedes ver todo el catálogo desde aquí, armar tu pedido y confirmarlo directo por WhatsApp con nosotros —
          sin intermediarios. Una vez confirmado, te compartimos un link para dar seguimiento a tu pedido paso a
          paso, desde que se recibe el pago hasta que se entrega.
        </p>
        <p>Hacemos envíos a todo México, y también puedes visitarnos en nuestra tienda física en {address}.</p>

        <h2>Encuéntranos</h2>
        <p>
          Síguenos en redes para ver lo nuevo primero, o escríbenos directo si tienes dudas sobre una prenda, tallas
          o un pedido — mientras más rápido, mejor.
        </p>
      </div>
    </div>
  )
}
