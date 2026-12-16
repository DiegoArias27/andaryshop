import type {
  Banner,
  BannerPlacement,
  Brand,
  Category,
  Collection,
  PackagesTile,
  PageLayoutEntry,
  PageLayoutPage,
  Product,
  PublicOrder,
  SizeOption,
  WholesaleTier,
} from './types'
import type { Customer } from '../context/customer-auth-context'
import type { CartItem } from '../context/cart-context'
import type { FavoriteProduct } from '../context/favorites-context'
import type { SavedQuote } from '../context/quotes-context'
import type { CatalogFilters } from '../context/catalog-filters-context'
import { getDeviceId } from '../utils/deviceId'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'
const CUSTOMER_TOKEN_KEY = 'andary-customer-token'

// The backend already writes most customer-reachable error strings in
// Spanish (e.g. "Stock insuficiente — …"), which pass straight through
// as-is below. This only covers the handful that are still raw English
// (generic CRUD scaffolding, shared with admin-only endpoints, or a
// catch-all like "Internal server error") — anything a shopper could
// otherwise see verbatim on a screen like ProductDetail's error state.
const FRIENDLY_ERROR_MESSAGES: Record<string, string> = {
  'Product not found': 'No encontramos este producto — puede que ya no esté disponible.',
  'Customer not found': 'No encontramos tu cuenta — intenta iniciar sesión de nuevo.',
  'idToken is required': 'No se pudo completar el inicio de sesión con Google. Intenta de nuevo.',
  'items is required': 'Tu carrito está vacío.',
  'Missing or invalid Authorization header': 'Tu sesión expiró — inicia sesión de nuevo.',
  'Invalid or expired token': 'Tu sesión expiró — inicia sesión de nuevo.',
  'Route not found': 'No pudimos conectar con el servidor. Intenta de nuevo en unos segundos.',
  'Duplicate entry': 'Ya existe un registro con esos datos.',
  'Internal server error': 'Algo salió mal de nuestro lado. Intenta de nuevo en unos segundos.',
}

// Carries the backend's stable `error` code (e.g. 'ghost_orders_blocked')
// alongside the already-friendly message, for the rare caller that needs to
// branch on WHICH error happened instead of just displaying it — a plain
// Error only has `.message`, which is the display text, not a stable key.
export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function friendlyStatusMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró — inicia sesión de nuevo.'
  if (status === 404) return 'No encontramos lo que buscabas.'
  if (status === 429) return 'Demasiados intentos. Espera un momento e intenta de nuevo.'
  if (status >= 500) return 'Algo salió mal de nuestro lado. Intenta de nuevo en unos segundos.'
  return 'Ocurrió un error. Intenta de nuevo.'
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem(CUSTOMER_TOKEN_KEY)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    // Sent on every call — harmless where the backend ignores it, and
    // createOrder/getMyUncontactedOrder are the only two that read it (see
    // getDeviceId).
    'X-Device-Id': getDeviceId(),
    ...(options?.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new Error('No hay conexión a internet. Revisa tu conexión e intenta de nuevo.')
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const rawMessage = body.error as string | undefined
    // `body.message` (set by a handful of endpoints alongside a stable
    // `error` code, e.g. createOrder's ghost_orders_blocked) is already
    // written as the exact sentence to show the customer — takes priority
    // over the raw `error` string, which is a code, not customer-facing
    // text, for those cases.
    const err = new ApiError(
      (body.message as string | undefined) ||
        (rawMessage && FRIENDLY_ERROR_MESSAGES[rawMessage]) ||
        rawMessage ||
        friendlyStatusMessage(res.status),
      res.status,
      rawMessage
    )
    throw err
  }

  if (res.status === 204) return undefined as T

  return res.json() as Promise<T>
}

export interface ProductQuery {
  category?: string
  brand?: string
  search?: string
  isNew?: boolean
  isFeatured?: boolean
}

export const api = {
  getCategories: () => request<Category[]>('/categories'),
  getPackagesTile: () => request<PackagesTile>('/packages-tile'),
  getBrands: () => request<Brand[]>('/brands'),
  getSizeOptions: () => request<SizeOption[]>('/size-options'),

  getProducts: (query: ProductQuery = {}) => {
    const params = new URLSearchParams()
    if (query.category) params.set('category', query.category)
    if (query.brand) params.set('brand', query.brand)
    if (query.search) params.set('search', query.search)
    if (query.isNew) params.set('isNew', 'true')
    if (query.isFeatured) params.set('isFeatured', 'true')
    const qs = params.toString()
    return request<Product[]>(`/products${qs ? `?${qs}` : ''}`)
  },

  getProductBySlug: (slug: string) => request<Product>(`/products/slug/${encodeURIComponent(slug)}`),

  getCollections: () => request<Collection[]>('/collections'),
  getBanners: (query: { placement?: BannerPlacement; categorySlug?: string } = {}) => {
    const params = new URLSearchParams()
    if (query.placement) params.set('placement', query.placement)
    if (query.categorySlug) params.set('categorySlug', query.categorySlug)
    const qs = params.toString()
    return request<Banner[]>(`/banners${qs ? `?${qs}` : ''}`)
  },
  getWholesaleTiers: () => request<WholesaleTier[]>('/wholesale-tiers'),
  getPageLayout: (page: PageLayoutPage) => request<PageLayoutEntry[]>(`/page-layouts/${page}`),

  // Public, keyed only by the caller's own IP — see UncontactedOrderBanner.
  // undefined (a 204) means no reminder to show.
  getMyUncontactedOrder: () => request<{ id: number } | undefined>('/orders/my-uncontacted'),

  // Recorded automatically whenever "Enviar pedido por WhatsApp" is
  // clicked (guest or logged in) — see admin's Pedidos page.
  createOrder: (data: {
    items: {
      productId: number
      size: string
      colorName: string
      name: string
      image: string | null
      unitPrice: number
      quantity: number
      isPreorder?: boolean
      isGift?: boolean
      collectionId?: number
      collectionName?: string
      tierKey?: string | null
    }[]
    notes?: string
  }) => request<{ id: number; token: string }>('/orders', { method: 'POST', body: JSON.stringify(data) }),
  // Public — the token alone (from the WhatsApp message/Mis pedidos) is
  // what authorizes this, no login needed. See OrderStatus.tsx.
  getOrderByToken: (token: string) => request<PublicOrder>(`/orders/public/${token}`),
  // Attaches a still-guest order to the account that just logged in — see
  // OrderStatus.tsx's "Inicia sesión para guardar este pedido".
  claimOrder: (token: string) => request<PublicOrder>(`/orders/public/${token}/claim`, { method: 'POST' }),
  // Only ever shows what was placed while actually logged in — a guest
  // order has no way to retroactively attach to an account. See
  // Account.tsx's "Mis pedidos".
  getMyOrders: () => request<PublicOrder[]>('/orders/mine'),
  // Guest equivalent of getMyOrders above — keyed by X-Device-Id (sent
  // automatically, see getDeviceId) instead of an account, for Account.tsx's
  // AuthGate.
  getMyOrdersByDevice: () => request<PublicOrder[]>('/orders/mine-by-device'),
  // Public too, same token-is-the-authorization rule as getOrderByToken —
  // lets the customer edit their own still-pending order (quitar una
  // línea, bajar la cantidad, agregar un reemplazo) from OrderStatus.tsx's
  // self-service editor. Note the field names here (productName/
  // mainImageUrl) match updateOrder's admin-side shape, NOT createOrder's
  // own (name/image) — this goes through the same replaceOrderItems() the
  // admin's edit screen uses, not createOrder.
  updateMyOrderItems: (
    token: string,
    items: {
      productId: number | null
      variantId?: number | null
      productName: string
      size: string | null
      colorName: string | null
      mainImageUrl: string | null
      unitPrice: number
      quantity: number
      discountAmount?: number
      isGift?: boolean
      isPreorder?: boolean
    }[]
  ) => request<PublicOrder>(`/orders/public/${token}/items`, { method: 'PATCH', body: JSON.stringify({ items }) }),

  getCurrentCustomer: () => request<{ customer: Customer }>('/customers/me'),

  getCustomerData: () =>
    request<{
      cart: CartItem[]
      favorites: FavoriteProduct[]
      sizePreferences: Record<string, string>
      quotes: SavedQuote[]
      catalogFilters: CatalogFilters
    }>('/customers/data'),
  saveCustomerData: (data: {
    cart: CartItem[]
    favorites: FavoriteProduct[]
    sizePreferences: Record<string, string>
    quotes: SavedQuote[]
    catalogFilters: CatalogFilters
  }) =>
    request<{
      cart: CartItem[]
      favorites: FavoriteProduct[]
      sizePreferences: Record<string, string>
      quotes: SavedQuote[]
      catalogFilters: CatalogFilters
    }>('/customers/data', {
      method: 'PUT',
      body: JSON.stringify(data),
      // Survives a reload/navigation that happens right after — e.g.
      // clicking "Limpiar" and immediately reloading — so the save isn't
      // dropped mid-flight, which would otherwise let the next load's
      // "trust the server" fetch pull back the stale pre-clear value.
      keepalive: true,
    }),
}

export { CUSTOMER_TOKEN_KEY, API_URL }
