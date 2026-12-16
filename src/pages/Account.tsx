import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Header from '../components/layout/Header'
import GoogleSignInButton from '../components/account/GoogleSignInButton'
import { api } from '../api/client'
import { compareSizes } from '../utils/sizes'
import { useSizeOrder } from '../hooks/useSizeOrder'
import type { Category, PublicOrder } from '../api/types'
import { formatPrice } from '../utils/currency'
import { useCustomerAuth } from '../hooks/useCustomerAuth'
import { useCart } from '../hooks/useCart'
import { useFavorites } from '../hooks/useFavorites'
import { useSizePreference } from '../hooks/useSizePreference'
import { useTheme } from '../hooks/useTheme'
import type { ThemeMode } from '../context/theme-context'
import { BackIcon, HeartIcon, CartIcon, BagIcon, SunIcon, MoonIcon, SystemIcon } from '../components/icons'
import TutorialChoiceModal from '../components/tour/TutorialChoiceModal'
import AccountSkeleton from '../components/account/AccountSkeleton'

const ORDER_STATUS_LABELS: Record<PublicOrder['status'], string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
}

function formatOrderDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return iso
  }
}

/** Logged in, shows what's attached to the account (createOrder stamps
 * customer_id from the auth header at creation time). Logged out, falls
 * back to the guest's own orders by device (see getMyOrdersByDevice) —
 * there's no way to retroactively attach a guest order to an account
 * afterward except one-by-one via claimOrder, so this is the only way a
 * guest ever sees a LIST of their own past orders instead of just the one
 * /pedido/:token link each order's WhatsApp message carried. */
function MyOrdersSection({ loggedIn }: { loggedIn: boolean }) {
  const [orders, setOrders] = useState<PublicOrder[] | null>(null)

  useEffect(() => {
    const request = loggedIn ? api.getMyOrders() : api.getMyOrdersByDevice()
    request.then(setOrders).catch(() => setOrders([]))
  }, [loggedIn])

  // Still loading — not shown yet at all, so there's no flash of the empty
  // state before the real list (if any) arrives.
  if (!orders) return null

  return (
    <div className="appearance-card">
      <h3 className="appearance-card__title my-orders__title">
        <BagIcon width={18} height={18} /> Mis pedidos
      </h3>
      {orders.length === 0 ? (
        <p className="my-orders__empty">Aún no has hecho ningún pedido. Cuando hagas uno, aparecerá aquí.</p>
      ) : (
        <ul className="my-orders__list">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/pedido/${o.token}`} className="my-orders__item">
                <div className="my-orders__item-info">
                  <span className="my-orders__item-folio">Pedido #{o.id}</span>
                  <span className="my-orders__item-meta">
                    {formatOrderDate(o.createdAt)} · {o.items.reduce((sum, i) => sum + i.quantity, 0)} artículo(s) ·{' '}
                    {formatPrice(o.total)}
                  </span>
                </div>
                <span className={`my-orders__item-status my-orders__item-status--${o.status}`}>
                  {ORDER_STATUS_LABELS[o.status]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  const chars = parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? '?']
  return chars.join('').toUpperCase()
}

function formatMemberSince(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('es-MX', { year: 'numeric', month: 'long' })
  } catch {
    return null
  }
}

function Profile() {
  const { customer, logout } = useCustomerAuth()
  const { totalItems } = useCart()
  const { favorites } = useFavorites()
  if (!customer) return null

  const memberSince = formatMemberSince(customer.createdAt)

  return (
    <div className="profile-card">
      <div className="profile-header">
        <div className="profile-avatar">{initials(customer.name)}</div>
        <div>
          <h2 className="profile-name">{customer.name}</h2>
          {memberSince && <p className="profile-since">Cliente desde {memberSince}</p>}
        </div>
      </div>

      {customer.email && (
        <div className="profile-contact">
          <div className="profile-contact__row">
            <span className="profile-contact__label">Correo</span>
            <span>{customer.email}</span>
          </div>
        </div>
      )}

      <div className="profile-links">
        <Link to="/favoritos" className="profile-link">
          <HeartIcon />
          <span>Mis favoritos</span>
          <span className="profile-link__count">{favorites.length}</span>
        </Link>
        <Link to="/carrito" className="profile-link">
          <CartIcon />
          <span>Mi carrito</span>
          <span className="profile-link__count">{totalItems}</span>
        </Link>
      </div>

      <MyOrdersSection loggedIn />
      <AppearanceSection />
      <SizePreferenceSection />
      <TourResetSection />

      <button className="btn btn--ghost btn--block" onClick={logout}>
        Cerrar sesión
      </button>
    </div>
  )
}

function AuthGate() {
  return (
    <div className="auth-card">
      <h2 className="auth-card__title">Bienvenido</h2>
      <p className="auth-card__subtitle">Inicia sesión con tu cuenta de Google para guardar tu carrito y favoritos.</p>
      <GoogleSignInButton />
      <MyOrdersSection loggedIn={false} />
      <AppearanceSection />
      <SizePreferenceSection />
      <TourResetSection />
    </div>
  )
}

/** Per-category preferred size — used for quick-add's auto-selected size and
 * to pre-fill the catalog's Talla filter, so the shopper doesn't have to
 * choose it every time. Used to live only in a first-visit modal (gone now,
 * replaced by a Cotizador/tutorial promo there); this is its only input now,
 * saved to this device and, once logged in, synced to the account. */
function SizePreferenceSection() {
  const { sizeByCategory, setSizeForCategory } = useSizePreference()
  const [categories, setCategories] = useState<Category[]>([])
  const [rawSizesByCategory, setRawSizesByCategory] = useState<Record<string, string[]> | null>(null)
  const sizeOrder = useSizeOrder()

  useEffect(() => {
    Promise.all([api.getCategories(), api.getProducts()])
      .then(([categoriesData, products]) => {
        setCategories(categoriesData)
        const seen: Record<string, Set<string>> = {}
        for (const p of products) {
          if (!p.category_slug) continue
          const set = seen[p.category_slug] ?? (seen[p.category_slug] = new Set())
          for (const v of p.variants) set.add(v.size)
        }
        const result: Record<string, string[]> = {}
        for (const [slug, sizes] of Object.entries(seen)) result[slug] = [...sizes]
        setRawSizesByCategory(result)
      })
      .catch(() => setRawSizesByCategory({}))
  }, [])

  const sizesByCategory = useMemo(() => {
    if (!rawSizesByCategory) return null
    const result: Record<string, string[]> = {}
    for (const [slug, sizes] of Object.entries(rawSizesByCategory)) {
      result[slug] = [...sizes].sort((a, b) => compareSizes(a, b, sizeOrder))
    }
    return result
  }, [rawSizesByCategory, sizeOrder])

  if (!sizesByCategory) return null
  const categoriesWithSizes = categories.filter((c) => (sizesByCategory[c.slug]?.length ?? 0) > 0)
  if (categoriesWithSizes.length === 0) return null

  return (
    <div className="appearance-card">
      <h3 className="appearance-card__title">Tu talla por categoría</h3>
      <p className="size-modal__hint">
        Así no tienes que elegirla cada vez — se guarda en este dispositivo y, si inicias sesión, en tu cuenta.
      </p>
      <div className="size-modal__categories">
        {categoriesWithSizes.map((c) => (
          <div key={c.id} className="size-modal__category">
            <span className="size-modal__category-name">{c.name}</span>
            <div className="size-modal__sizes">
              {sizesByCategory[c.slug].map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`size-modal__chip ${sizeByCategory[c.slug] === size ? 'size-modal__chip--active' : ''}`}
                  onClick={() => setSizeForCategory(c.slug, size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TourResetSection() {
  const [showChoice, setShowChoice] = useState(false)

  return (
    <div className="appearance-card">
      <h3 className="appearance-card__title">¿Necesitas ayuda?</h3>
      <button type="button" className="btn btn--ghost btn--block" onClick={() => setShowChoice(true)}>
        Ver el tutorial de nuevo
      </button>
      {showChoice && <TutorialChoiceModal onClose={() => setShowChoice(false)} />}
    </div>
  )
}

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: typeof SunIcon }[] = [
  { mode: 'light', label: 'Claro', icon: SunIcon },
  { mode: 'dark', label: 'Oscuro', icon: MoonIcon },
  { mode: 'system', label: 'Sistema', icon: SystemIcon },
]

function AppearanceSection() {
  const { mode, setMode } = useTheme()

  return (
    <div className="appearance-card">
      <h3 className="appearance-card__title">Apariencia</h3>
      <div className="appearance-options">
        {THEME_OPTIONS.map(({ mode: optionMode, label, icon: Icon }) => (
          <button
            key={optionMode}
            type="button"
            className={mode === optionMode ? 'appearance-option appearance-option--active' : 'appearance-option'}
            onClick={() => setMode(optionMode)}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Account() {
  const { customer, loading } = useCustomerAuth()

  return (
    <div className="page page--account">
      <Header variant="home" />
      <div className="catalog-content">
        <div className="page-title-row">
          <Link to="/" className="icon-btn page-title-row__back" aria-label="Volver al catálogo">
            <BackIcon />
          </Link>
          <h1>Mi cuenta</h1>
        </div>

        {loading ? <AccountSkeleton /> : customer ? <Profile /> : <AuthGate />}
      </div>
    </div>
  )
}
