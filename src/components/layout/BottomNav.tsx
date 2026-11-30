import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useCustomerAuth } from '../../hooks/useCustomerAuth'
import { useFavorites } from '../../hooks/useFavorites'
import { AccountIcon, HeartIcon, HomeIcon, SearchIcon } from '../icons'
import { showAndFocusMobileSearchInput } from '../../utils/mobileSearchFocus'

export default function BottomNav() {
  const { customer } = useCustomerAuth()
  const { favorites } = useFavorites()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const searchOpen = location.pathname === '/' && searchParams.get('buscar') === '1'
  // Picking a category or "Paquetes" keeps the path at "/" (just the query
  // string changes), so NavLink's own path-only `isActive` kept showing
  // Inicio as selected no matter which category was picked — only count as
  // "on Inicio" when neither filter is in the URL.
  const isHome = location.pathname === '/' && !searchParams.get('categoria') && !searchParams.get('paquetes')

  function handleSearchClick() {
    // Keeps whatever's already in the URL (categoria=sudaderas, paquetes=1…)
    // — this used to hardcode a bare "/?buscar=1", which dropped the
    // current category entirely and dumped the customer back on the home
    // view just for opening search from inside one.
    const next = new URLSearchParams(searchParams)
    if (searchOpen) {
      next.delete('buscar')
      navigate(`/?${next.toString()}`)
      return
    }
    // iOS only opens the keyboard for a focus() still inside this click —
    // if the search box is already on screen (we're already on the
    // catalog), grab it and focus it right now instead of waiting for the
    // navigate() below to reopen it asynchronously. See mobileSearchFocus.ts.
    showAndFocusMobileSearchInput()
    next.set('buscar', '1')
    navigate(`/?${next.toString()}`)
  }

  return (
    <nav className="bottom-nav">
      <NavLink to="/" end className={() => `bottom-nav__item ${isHome ? 'active' : ''}`}>
        <HomeIcon filled={isHome} />
        <span>Inicio</span>
      </NavLink>
      <button type="button" className="bottom-nav__item" onClick={handleSearchClick}>
        <SearchIcon filled={searchOpen} />
        <span>Buscar</span>
      </button>
      <NavLink to="/favoritos" className="bottom-nav__item">
        {({ isActive }) => (
          <>
            <span className="bottom-nav__icon-wrap">
              <HeartIcon filled={isActive} />
              {favorites.length > 0 && (
                <span className="bottom-nav__badge">{favorites.length > 99 ? '99+' : favorites.length}</span>
              )}
            </span>
            <span>Favoritos</span>
          </>
        )}
      </NavLink>
      <NavLink to="/cuenta" className="bottom-nav__item" data-tour="account-nav">
        {({ isActive }) => (
          <>
            <span className="bottom-nav__icon-wrap">
              <AccountIcon filled={isActive} />
              {customer && <span className="bottom-nav__dot" />}
            </span>
            <span>Cuenta</span>
          </>
        )}
      </NavLink>
    </nav>
  )
}
