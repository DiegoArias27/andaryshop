import { WarningIcon, WhatsappIcon } from '../icons'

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
        <p className="confirm-order-modal__warning">
          <WarningIcon className="confirm-order-modal__warning-icon" />
          Se va a abrir WhatsApp. <strong>Si no envías ese mensaje, tu pedido no se procesará.</strong>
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
