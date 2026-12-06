import Header from '../components/layout/Header'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const FAQS: { question: string; answer: string }[] = [
  {
    question: '¿Cómo hago un pedido?',
    answer:
      'Agrega las prendas que quieras al carrito (o arma tu pedido desde el cotizador) y confírmalo por WhatsApp — ahí mismo cerramos los detalles contigo.',
  },
  {
    question: '¿Qué métodos de pago aceptan?',
    answer: 'Efectivo, tarjeta (débito o crédito) y transferencia.',
  },
  {
    question: '¿Hacen envíos a todo México?',
    answer: 'Sí, hacemos envíos a toda la república. También puedes recoger en nuestra tienda física en Aguascalientes.',
  },
  {
    question: '¿Puedo dar seguimiento a mi pedido?',
    answer:
      'Sí — en cuanto confirmamos tu pedido por WhatsApp te compartimos un link personal donde puedes ver en qué va: pago recibido, empaquetando, enviado y entregado.',
  },
  {
    question: '¿Puedo editar mi pedido después de hacerlo?',
    answer:
      'Sí, desde ese mismo link de seguimiento puedes cambiar cantidades o prendas, siempre y cuando tu pedido todavía no haya sido enviado.',
  },
  {
    question: '¿Cómo tramito un cambio o una devolución?',
    answer: 'Escríbenos por WhatsApp con tu número de pedido y lo vemos directamente contigo.',
  },
]

/** Plain static content, same pattern as PrivacyPolicy.tsx/AboutUs.tsx —
 * native <details>/<summary> instead of a custom accordion component: no JS
 * needed, accessible by default, and every answer is readable in the raw
 * HTML for a crawler that doesn't execute JS (unlike the rest of this
 * client-only-rendered app). */
export default function Faq() {
  useDocumentMeta({
    title: 'Preguntas frecuentes',
    description: 'Cómo hacer un pedido, métodos de pago, envíos, seguimiento y cambios/devoluciones en ANDARY SHOP.',
    path: '/preguntas-frecuentes',
  })

  return (
    <div className="page page--detail">
      <Header variant="detail" />
      <div className="legal-page">
        <h1>Preguntas frecuentes</h1>
        <div className="faq-list">
          {FAQS.map((faq) => (
            <details key={faq.question} className="faq-item">
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  )
}
