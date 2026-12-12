import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { CartProvider } from './context/CartContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { CustomerAuthProvider } from './context/CustomerAuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { PackageBuilderProvider } from './context/PackageBuilderContext'
import { OrderEditProvider } from './context/OrderEditContext'
import { SizePreferenceProvider } from './context/SizePreferenceContext'
import { QuotesProvider } from './context/QuotesContext'
import { CatalogFiltersProvider } from './context/CatalogFiltersContext'
import { ToastProvider } from './context/ToastContext'
import AccountSync from './components/account/AccountSync'
import GoogleLoginCallback from './components/account/GoogleLoginCallback'
import BottomNav from './components/layout/BottomNav'
import Footer from './components/layout/Footer'
import PullToRefresh from './components/layout/PullToRefresh'
import ScrollToTopButton from './components/layout/ScrollToTopButton'
import ScrollToTopOnNavigate from './components/layout/ScrollToTopOnNavigate'
import Snowfall from './components/layout/Snowfall'
import SantaSleigh from './components/layout/SantaSleigh'
import CartBubble from './components/cart/CartBubble'
import CartDrawer from './components/cart/CartDrawer'
import UncontactedOrderBanner from './components/layout/UncontactedOrderBanner'
import CotizadorBubble from './components/product/CotizadorBubble'
import PackagePickerBar from './components/product/PackagePickerBar'
import OrderEditBar from './components/product/OrderEditBar'
import OrderDraftDrawer from './components/product/OrderDraftDrawer'
import OnboardingTour from './components/tour/OnboardingTour'
import { useOrderEdit } from './hooks/useOrderEdit'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Favorites from './pages/Favorites'
import Account from './pages/Account'
import Cotizador from './pages/Cotizador'
import OrderStatus from './pages/OrderStatus'
import PrivacyPolicy from './pages/PrivacyPolicy'
import AboutUs from './pages/AboutUs'
import Contact from './pages/Contact'
import Faq from './pages/Faq'
import NotFound from './pages/NotFound'

function Layout() {
  const location = useLocation()
  const { active: orderEditActive } = useOrderEdit()
  const hideBottomNav = location.pathname.startsWith('/producto/')
  // The package picker bar is about building a selection while browsing the
  // catalog — showing it over the account page (login/orders/profile) makes
  // no sense there and just floats an orphaned "cancelar selección" pill.
  // Same reasoning hides the order-edit bar — its target page,
  // /pedido/:token, already shows the same draft inline.
  const hidePackagePicker =
    location.pathname.startsWith('/cuenta') ||
    location.pathname.startsWith('/cotizador') ||
    location.pathname.startsWith('/pedido')

  return (
    <div className="app-shell">
      <UncontactedOrderBanner />
      <PullToRefresh />
      <GoogleLoginCallback />
      <Snowfall />
      <SantaSleigh />
      <ScrollToTopOnNavigate />
      <main className={hideBottomNav ? 'app-main app-main--full' : 'app-main'}>
        <div className="route-content">
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/producto/:slug" element={<ProductDetail />} />
            <Route path="/carrito" element={<Cart />} />
            <Route path="/favoritos" element={<Favorites />} />
            <Route path="/cuenta" element={<Account />} />
            <Route path="/cotizador" element={<Cotizador />} />
            <Route path="/pedido/:token" element={<OrderStatus />} />
            <Route path="/aviso-de-privacidad" element={<PrivacyPolicy />} />
            <Route path="/nosotros" element={<AboutUs />} />
            <Route path="/contacto" element={<Contact />} />
            <Route path="/preguntas-frecuentes" element={<Faq />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
        <Footer />
      </main>
      <ScrollToTopButton />
      <CartBubble />
      <CotizadorBubble />
      <CartDrawer />
      {!hidePackagePicker && <OrderDraftDrawer />}
      {!hidePackagePicker && !orderEditActive && <PackagePickerBar />}
      {!hidePackagePicker && <OrderEditBar />}
      {!hideBottomNav && <BottomNav />}
      <OnboardingTour />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <CustomerAuthProvider>
          <CartProvider>
            <FavoritesProvider>
              <SizePreferenceProvider>
                <QuotesProvider>
                  <CatalogFiltersProvider>
                    <PackageBuilderProvider>
                      <OrderEditProvider>
                        <AccountSync>
                          <BrowserRouter>
                            <Layout />
                          </BrowserRouter>
                        </AccountSync>
                      </OrderEditProvider>
                    </PackageBuilderProvider>
                  </CatalogFiltersProvider>
                </QuotesProvider>
              </SizePreferenceProvider>
            </FavoritesProvider>
          </CartProvider>
        </CustomerAuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
