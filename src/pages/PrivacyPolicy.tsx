import Header from '../components/layout/Header'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

/** Plain static content — same pattern as NotFound/other simple pages,
 * just wrapped in the normal page/detail header so it's reachable from a
 * real URL (linked from the footer and from Cart's "enviar pedido" step,
 * and also the one Google's OAuth consent screen asks for). */
export default function PrivacyPolicy() {
  const address = import.meta.env.VITE_STORE_ADDRESS || 'Casuarina 120 B, Circunvalación Nte., 20020 Aguascalientes, Ags.'
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined

  // Without its own title/description this inherited the homepage's —
  // Google then showed this page in search results with the exact same
  // snippet as the real homepage, confusingly.
  useDocumentMeta({
    title: 'Aviso de Privacidad',
    description: 'Aviso de privacidad de ANDARY SHOP: qué datos personales recabamos, para qué los usamos y cómo ejercer tus derechos ARCO.',
    path: '/aviso-de-privacidad',
  })

  return (
    <div className="page page--detail">
      <Header variant="detail" />
      <div className="legal-page">
        <h1>Aviso de Privacidad</h1>
        <p className="legal-page__updated">Última actualización: 2 de diciembre de 2026.</p>

        <p>
          ANDARY SHOP (en adelante, "nosotros" o "la tienda"), con domicilio en {address}, es responsable del
          tratamiento de tus datos personales conforme a lo establecido en la Ley Federal de Protección de Datos
          Personales en Posesión de los Particulares (LFPDPPP).
        </p>

        <h2>1. Datos personales que recabamos</h2>
        <p>Dependiendo de cómo uses el sitio, podemos recabar:</p>
        <ul>
          <li>Datos de identificación y contacto: nombre, correo electrónico y número de teléfono.</li>
          <li>
            Si inicias sesión con Google: tu nombre, correo electrónico y foto de perfil asociados a esa cuenta.
          </li>
          <li>
            Historial de pedidos, productos agregados al carrito, tus favoritos y preferencias de talla/categoría,
            para que tu cuenta se mantenga igual entre dispositivos.
          </li>
          <li>Las notas o mensajes que nos envíes al hacer un pedido.</li>
        </ul>
        <p>
          <strong>No recabamos datos de tarjetas ni de pago directamente en el sitio</strong> — el precio final y la
          forma de pago se confirman por WhatsApp directamente contigo.
        </p>

        <h2>2. Finalidades del tratamiento</h2>
        <p>Usamos tus datos personales para:</p>
        <ul>
          <li>Procesar y dar seguimiento a tus pedidos.</li>
          <li>Contactarte (por WhatsApp, correo o teléfono) sobre tu pedido o tu cuenta.</li>
          <li>Crear y mantener tu cuenta, incluyendo tu carrito y favoritos entre visitas.</li>
          <li>Mejorar nuestro catálogo y servicio.</li>
          <li>Enviarte promociones u ofertas, solo si tú lo autorizas.</li>
        </ul>

        <h2>3. Transferencia de datos</h2>
        <p>
          No vendemos ni compartimos tus datos personales con terceros para fines de mercadotecnia ajena a ANDARY
          SHOP. Sí compartimos la información estrictamente necesaria con proveedores que nos ayudan a operar la
          tienda (por ejemplo, Google, para el inicio de sesión y para analítica con Google Analytics; Microsoft, para
          analítica con Clarity; y proveedores de hospedaje y almacenamiento en la nube), quienes están obligados a
          proteger tus datos conforme a esta misma ley.
        </p>

        <h2>4. Derechos ARCO</h2>
        <p>
          Tienes derecho a Acceder, Rectificar, Cancelar u Oponerte (derechos ARCO) al uso de tus datos personales,
          así como a revocar el consentimiento que nos hayas otorgado. Para ejercer cualquiera de estos derechos,
          escríbenos{' '}
          {whatsapp ? (
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
              por WhatsApp
            </a>
          ) : (
            'por WhatsApp'
          )}{' '}
          indicando tu nombre y la solicitud que deseas realizar.
        </p>

        <h2>5. Uso de cookies, almacenamiento local y analítica</h2>
        <p>
          Usamos el almacenamiento local de tu navegador para recordar tu carrito, favoritos y preferencias mientras
          navegas como invitado. Si inicias sesión, esta misma información se guarda en tu cuenta para que te
          acompañe entre dispositivos.
        </p>
        <p>
          También usamos <strong>Google Analytics</strong> y <strong>Microsoft Clarity</strong> para entender cómo se
          usa el sitio (qué páginas se visitan, desde dónde llegan los visitantes, en qué partes de la pantalla hacen
          clic). Estas herramientas pueden usar cookies propias y registrar tu actividad de navegación de forma
          agregada; no las usamos para identificarte personalmente ni para fines distintos a mejorar la tienda.
        </p>

        <h2>6. Cambios a este aviso</h2>
        <p>
          Podemos actualizar este aviso de privacidad en cualquier momento. Cualquier cambio será publicado en esta
          misma página con su fecha de actualización correspondiente.
        </p>

        <h2>7. Contacto</h2>
        <p>
          Si tienes dudas sobre este aviso de privacidad o sobre el uso de tus datos personales, puedes contactarnos
          {whatsapp && (
            <>
              {' '}
              por{' '}
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </>
          )}
          .
        </p>
      </div>
    </div>
  )
}
