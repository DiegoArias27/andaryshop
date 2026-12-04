import { useLocalStorage } from '../../hooks/useLocalStorage'
import { CloseIcon } from '../icons'

/** Shown once on the homepage until the customer dismisses it — a quick
 * pointer to the Cotizador (wholesale pricing) and an easy way to replay the
 * guided tour, instead of asking them to pick a size up front. */
export default function SizePreferenceModal() {
  const [dismissed, setDismissed] = useLocalStorage('andary-size-modal-dismissed', false)
  // OnboardingTour auto-launches the moment this modal closes (it polls
  // `andary-size-modal-dismissed`) UNLESS `andary-tour-seen` is already
  // true — closing with the X/backdrop (declining both tutorial options)
  // left that flag at its default `false`, so it auto-started the full
  // "cómo comprar" tour anyway, as if "Ver tutorial de cómo comprar" had
  // been tapped. Marking it seen here is what a plain dismiss should
  // actually mean: no tutorial, full stop.
  const [, setTourSeen] = useLocalStorage('andary-tour-seen', false)

  if (dismissed) return null

  function handleDismiss() {
    setDismissed(true)
    setTourSeen(true)
  }

  function startTour(mode: 'full' | 'cotizador') {
    setDismissed(true)
    localStorage.setItem('andary-tour-mode', mode)
    localStorage.removeItem('andary-tour-seen')
    // A full reload (not react-router navigate) — OnboardingTour has been
    // mounted since the app started and already read `andary-tour-seen` (and
    // `andary-tour-mode`) into its own state once; only a fresh mount picks
    // up the cleared/updated flags.
    window.location.href = '/'
  }

  return (
    <div className="size-modal-overlay" onClick={handleDismiss} data-no-pull-refresh>
      <div className="size-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="size-modal__close" onClick={handleDismiss} aria-label="Cerrar">
          <CloseIcon />
        </button>
        <h2>💡 ¿Compras por mayoreo?</h2>
        <p className="size-modal__quote-promo">
          Usa nuestro <strong>Cotizador</strong> y descubre el precio por pieza según cuánto pidas — mientras más
          juntas, menos pagas.
        </p>
        <button type="button" className="btn btn--primary size-modal__done" onClick={() => startTour('cotizador')}>
          Ver tutorial del Cotizador
        </button>
        <button type="button" className="btn btn--ghost size-modal__tutorial-btn" onClick={() => startTour('full')}>
          Ver tutorial de cómo comprar
        </button>
      </div>
    </div>
  )
}
