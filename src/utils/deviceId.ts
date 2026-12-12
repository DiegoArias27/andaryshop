const KEY = 'andary-device-id'

/** A random id persisted in this browser (localStorage — survives closing
 * and reopening, unlike sessionStorage) that identifies THIS device, not
 * the network it happens to be on. Sent on every request (see api/client's
 * X-Device-Id header) so the backend's "ghost order" check (createOrder's
 * ghost_orders_blocked, getMyUncontactedOrder) can tell apart several
 * people sharing one WiFi/IP, while still recognizing the same browser if
 * it comes back days later. */
export function getDeviceId(): string {
  let id = localStorage.getItem(KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(KEY, id)
  }
  return id
}
