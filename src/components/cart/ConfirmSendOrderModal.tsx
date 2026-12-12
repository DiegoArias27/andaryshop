import { WhatsappIcon } from '../icons'

/** Shown right before a "pedido" button actually opens WhatsApp — makes it
 * explicit that the order only counts once that WhatsApp message is sent,
 * since some pedidos were landing in the admin panel with no message ever
 * sent (customer closed the tab, no WhatsApp on their device, etc.) and
 * there is no way to detect that server-side. Doesn't open the WhatsApp tab
 * itself; the caller does that inside onConfirm so it stays a direct result
 * of this click (dodges the popup blocker same as the original button did). */
export default function ConfirmSendOrderModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="size-modal-overlay" onClick={onCancel} data-no-pull-refresh>
      <div className="size-modal confirm-order-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Antes de enviar tu pedido</h2>
        <p className="size-modal__hint">
          Va a abrirse WhatsApp con tu pedido ya escrito. <strong>Debes enviar ese mensaje</strong> para que tu
          pedido quede confirmado — si cierras WhatsApp sin enviarlo, tu pedido no se procesará.
        </p>
        <div className="confirm-order-modal__actions">
          <button type="button" className="btn btn--whatsapp btn--block" onClick={onConfirm}>
            <WhatsappIcon /> Entendido, continuar
          </button>
          <button type="button" className="btn btn--ghost btn--block" onClick={onCancel}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}
