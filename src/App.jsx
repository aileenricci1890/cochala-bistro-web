import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AboutUs,
  Categories,
  CityGallery,
  FeaturedProducts,
  Flavors,
  Header,
  Hero,
  HowItWorks,
  Locations,
  Menu,
  Promotions,
  SiteFooter,
  Toast,
} from './components/index.js'
import { CartDrawer, CartFab, ProductModal } from './order-components'
import CustomerPortal from './CustomerPortal'
import {
  categories,
  cityCarousels,
  featuredProductNames,
  flavorProductNames,
  menuFilters,
  menuProductNames,
  products as demoProducts,
  promotions as demoPromotions,
  steps,
  whatsappNumber,
} from './data'
import {
  createOrder,
  fetchProducts,
  isSupabaseConfigured,
  supabase,
} from './supabase'
import './App.css'
import './cart.css'

const routeSections = {
  '/': 'inicio',
  '/menu': 'menu',
  '/sabores': 'sabores',
  '/promociones': 'promociones',
  '/nosotros': 'nosotros',
  '/cochabamba': 'cochabamba',
  '/ubicaciones': 'ubicaciones',
  '/gestion': 'gestion',
  '/mis-pedidos': 'gestion',
}

const appBase = import.meta.env.BASE_URL.replace(/\/$/, '')

function currentRoute() {
  let pathname = window.location.pathname
  if (appBase && (pathname === appBase || pathname.startsWith(`${appBase}/`))) {
    pathname = pathname.slice(appBase.length) || '/'
  }
  return pathname.replace(/\/$/, '') || '/'
}

function RouteNotFound({ onHome }) {
  return (
    <section className="section route-not-found" role="status">
      <p className="eyebrow">Error 404</p>
      <h1>Esta página no existe</h1>
      <p>La dirección puede haber cambiado o no ser válida.</p>
      <button className="btn btn-primary" type="button" onClick={onHome}>Volver al inicio</button>
    </section>
  )
}

const demoCatalog = [
  ...demoProducts,
  ...demoPromotions.map((product) => ({ ...product, category: 'promocion', isPromotion: true })),
]

const demoProductCatalog = new Map(demoCatalog.map((product) => [product.name, product]))

function readSavedCart() {
  try {
    const savedCart = JSON.parse(window.localStorage.getItem('cochala_cart') || '[]')
    if (!Array.isArray(savedCart)) return []

    return savedCart.filter((item) => (
      item && demoProductCatalog.has(item.name) && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 20
    ))
  } catch {
    return []
  }
}

function App() {
  const [activeFilter, setActiveFilter] = useState('todos')
  const [activeSection, setActiveSection] = useState('inicio')
  const [route, setRoute] = useState(currentRoute)
  const [customerUser, setCustomerUser] = useState(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [catalog, setCatalog] = useState(demoCatalog)
  const [catalogReady, setCatalogReady] = useState(false)
  const [catalogError, setCatalogError] = useState(isSupabaseConfigured
    ? ''
    : 'Supabase aún no está configurado. El catálogo de muestra se puede explorar, pero no se pueden registrar pedidos.')
  const [modalProduct, setModalProduct] = useState(null)
  const [modalQuantity, setModalQuantity] = useState(1)
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState(readSavedCart)
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [deliveryType, setDeliveryType] = useState('recoger')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [comment, setComment] = useState('')
  const [privacyConsent, setPrivacyConsent] = useState(false)
  const [addressError, setAddressError] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutResult, setCheckoutResult] = useState(null)
  const [toastMessage, setToastMessage] = useState('')
  const toastTimer = useRef(null)
  const addressInputRef = useRef(null)

  const productCatalog = useMemo(
    () => new Map(catalog.map((product) => [product.name, product])),
    [catalog],
  )
  const featuredProducts = useMemo(
    () => featuredProductNames.map((name) => productCatalog.get(name)).filter(Boolean),
    [productCatalog],
  )
  const menuProducts = useMemo(
    () => menuProductNames.map((name) => productCatalog.get(name)).filter(Boolean),
    [productCatalog],
  )
  const flavorProducts = useMemo(
    () => flavorProductNames.map((name) => productCatalog.get(name)).filter(Boolean),
    [productCatalog],
  )
  const activePromotions = catalog.filter((product) => product.isPromotion)
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0)
  const cartTotal = cart.reduce((sum, item) => {
    const product = productCatalog.get(item.name)
    return sum + (product ? product.price * item.qty : 0)
  }, 0)
  const overlayOpen = Boolean(modalProduct) || cartOpen

  useEffect(() => {
    function syncRoute() {
      setRoute(currentRoute())
    }
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user || null
      setCustomerUser(user)
      setAuthReady(true)
      if (user) {
        setCustomerName(user.user_metadata?.full_name || '')
        setPhone(user.phone || '')
      } else {
        setCustomerName('')
        setPhone('')
      }
    })

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setCheckoutError(`No se pudo comprobar la sesión: ${error.message}`)
      }
      const user = data.session?.user || null
      setCustomerUser(user)
      if (user) {
        setCustomerName(user.user_metadata?.full_name || '')
        setPhone(user.phone || '')
      }
      setAuthReady(true)
    }).catch((error) => {
      setCheckoutError(`No se pudo comprobar la sesión: ${error.message}`)
      setAuthReady(true)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (route === '/gestion' || route === '/mis-pedidos' || !isSupabaseConfigured) return undefined

    let active = true
    fetchProducts().then((remoteProducts) => {
      if (!active) return
      setCatalog(remoteProducts)
      setCatalogReady(true)
      setCatalogError('')
    }).catch((error) => {
      if (!active) return
      setCatalog([])
      setCatalogReady(false)
      setCatalogError(`No se pudo cargar el catálogo de Supabase: ${error.message}`)
    })

    return () => {
      active = false
    }
  }, [route])

  useEffect(() => {
    if (!(route in routeSections)) return
    const target = routeSections[route]
    requestAnimationFrame(() => {
      if (target === 'inicio') window.scrollTo({ top: 0, behavior: 'smooth' })
      else document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [route])

  useEffect(() => {
    function updateActiveSection() {
      const currentSection = [...document.querySelectorAll('main section[id]')]
        .filter((section) => section.getBoundingClientRect().top <= 140)
        .at(-1)
      setActiveSection(currentSection?.id || 'inicio')
    }

    updateActiveSection()
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    return () => window.removeEventListener('scroll', updateActiveSection)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem('cochala_cart', JSON.stringify(cart))
    } catch {
      // The cart remains usable for this session when browser storage is unavailable.
    }
  }, [cart])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  useEffect(() => {
    if (!overlayOpen) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setModalProduct(null)
        setCartOpen(false)
      }
    }

    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [overlayOpen])

  function notify(message) {
    window.clearTimeout(toastTimer.current)
    setToastMessage(message)
    toastTimer.current = window.setTimeout(() => setToastMessage(''), 2500)
  }

  function navigate(path, { replace = false } = {}) {
    const nextRoute = path.replace(/\/$/, '') || '/'
    if (nextRoute === route) return
    const destination = `${appBase}${nextRoute === '/' ? '/' : nextRoute}`
    window.history[replace ? 'replaceState' : 'pushState']({}, '', destination)
    setRoute(nextRoute)
  }

  function handleInternalNavigation(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const anchor = event.target.closest('a[href]')
    if (!anchor || anchor.target || anchor.hasAttribute('download')) return
    const url = new URL(anchor.href, window.location.href)
    if (url.origin !== window.location.origin || !url.hash) return
    const section = decodeURIComponent(url.hash.slice(1))
    const destination = Object.entries(routeSections).find(([, id]) => id === section)?.[0]
    if (!destination) return
    event.preventDefault()
    navigate(destination)
  }

  function openOrder(productName) {
    if (!catalogReady) {
      notify(catalogError || 'El catálogo todavía no está disponible para registrar pedidos.')
      return
    }

    if (productName === 'Pedido general') {
      setModalProduct(null)
      setCartOpen(true)
      return
    }

    const product = productCatalog.get(productName)
    if (!product) {
      notify('Este producto no está disponible en el catálogo.')
      return
    }

    setModalQuantity(1)
    setModalProduct(product)
    setCartOpen(false)
  }

  function addToCart(product, quantity) {
    if (!catalogReady || !product.id || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      notify('No se pudo validar el producto. Actualiza el catálogo e inténtalo de nuevo.')
      return
    }

    setCart((items) => {
      const existingItem = items.find((item) => item.name === product.name)
      if (existingItem) {
        if (existingItem.qty + quantity > 20) {
          notify('Puedes pedir hasta 20 unidades de cada producto.')
          return items
        }
        return items.map((item) => item.name === product.name
          ? { ...item, qty: item.qty + quantity }
          : item)
      }
      return [...items, { name: product.name, qty: quantity }]
    })

    setModalProduct(null)
    setCartOpen(true)
    setCheckoutResult(null)
    setCheckoutError('')
    notify(`${quantity} x ${product.name} agregado al carrito`)
  }

  function changeCartQuantity(productName, delta) {
    setCart((items) => items
      .map((item) => item.name === productName
        ? { ...item, qty: Math.min(20, item.qty + delta) }
        : item)
      .filter((item) => item.qty > 0))
  }

  function removeFromCart(productName) {
    setCart((items) => items.filter((item) => item.name !== productName))
    setCheckoutResult(null)
  }

  function changeDeliveryType(type) {
    setDeliveryType(type)
    if (type === 'recoger') setAddressError(false)
  }

  async function handleCheckout(event) {
    event.preventDefault()
    setCheckoutError('')
    if (cart.length === 0 || checkoutBusy || checkoutResult) return
    if (!customerUser?.id) {
      setCheckoutError('Inicia sesión desde “Mis pedidos” antes de registrar un pedido.')
      return
    }
    if (!isSupabaseConfigured || !catalogReady) {
      setCheckoutError(catalogError || 'El catálogo remoto no está disponible.')
      return
    }

    const trimmedName = customerName.trim()
    const trimmedPhone = phone.trim()
    if (trimmedName.length < 1 || trimmedName.length > 160) {
      setCheckoutError('Escribe un nombre de hasta 160 caracteres.')
      return
    }
    if (trimmedPhone.length < 7 || trimmedPhone.length > 32 || !/^\+?[0-9][0-9 ()-]{5,30}$/.test(trimmedPhone)) {
      setCheckoutError('Escribe un teléfono válido con prefijo de país si corresponde.')
      return
    }
    if (comment.length > 500) {
      setCheckoutError('El comentario supera los 500 caracteres.')
      return
    }
    if (!privacyConsent) {
      setCheckoutError('Confirma el uso de tus datos para gestionar y enviar el pedido.')
      return
    }

    const address = deliveryAddress.trim()
    if (deliveryType === 'delivery' && !address) {
      setAddressError(true)
      setCheckoutError('Escribe tu dirección para el delivery.')
      addressInputRef.current?.focus()
      return
    }

    const orderItems = cart.map((item) => {
      const product = productCatalog.get(item.name)
      return product && Number.isInteger(item.qty) && item.qty >= 1 && item.qty <= 20
        ? { productId: product.id, quantity: item.qty }
        : null
    })
    if (orderItems.some((item) => !item)) {
      setCheckoutError('El carrito contiene productos no válidos. Actualiza el catálogo e inténtalo de nuevo.')
      return
    }

    setCheckoutBusy(true)
    try {
      const order = await createOrder({
        customerName: trimmedName,
        phone: trimmedPhone,
        deliveryType: deliveryType === 'delivery' ? 'delivery' : 'pickup',
        address: deliveryType === 'delivery' ? address : null,
        comment: comment.trim(),
        items: orderItems,
      })
      const lines = ['¡Hola Cochala Bistro! Registré este pedido:', `Pedido #${order.number}`, '']
      order.items.forEach((item) => {
        lines.push(`${item.quantity} x ${item.product_name} — Bs. ${Number(item.line_total).toFixed(2)}`)
      })
      lines.push('', `Total confirmado: Bs. ${Number(order.total).toFixed(2)}`, `Nombre: ${trimmedName}`, `Teléfono: ${trimmedPhone}`)
      if (deliveryType === 'delivery') {
        lines.push('Tipo de entrega: Delivery', `Dirección: ${address}`)
      } else {
        lines.push('Tipo de entrega: Recojo en el local')
      }
      if (comment.trim()) lines.push(`Comentario: ${comment.trim()}`)

      setCheckoutResult({
        number: order.number,
        total: order.total,
        whatsappUrl: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`,
      })
      setCart([])
      notify(`Pedido #${order.number} guardado. Continúa por WhatsApp para coordinarlo.`)
    } catch (error) {
      setCheckoutError(`No se pudo registrar el pedido; no se abrió WhatsApp. ${error.message}`)
    } finally {
      setCheckoutBusy(false)
    }
  }

  return (
    <>
      <div onClick={handleInternalNavigation}>
      {route !== '/gestion' && route !== '/mis-pedidos' && <Header activeSection={activeSection} />}
      <main>
        {route === '/gestion' || route === '/mis-pedidos' ? <CustomerPortal onBack={() => navigate('/')} /> : !(route in routeSections) ? <RouteNotFound onHome={() => navigate('/')} /> : <>
        {catalogError && <p className="catalog-notice" role={isSupabaseConfigured ? 'alert' : 'status'}>{catalogError}</p>}
        {!catalogReady && isSupabaseConfigured && !catalogError && <p className="catalog-notice catalog-loading" role="status">Conectando con el catálogo remoto…</p>}
        <Hero />
        <Categories categories={categories} />
        <FeaturedProducts products={featuredProducts} onOrder={openOrder} />
        <Menu
          products={menuProducts}
          filters={menuFilters}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onOrder={openOrder}
        />
        <Flavors products={flavorProducts} />
        <Promotions promotions={activePromotions} onOrder={openOrder} />
        <AboutUs />
        <CityGallery carousels={cityCarousels} />
        <HowItWorks steps={steps} />
        <Locations onOrder={openOrder} />
        </>}
      </main>
      {route !== '/gestion' && route !== '/mis-pedidos' && <SiteFooter />}
      </div>
      {route !== '/gestion' && route !== '/mis-pedidos' && <>
        <CartFab count={cartCount} onOpen={() => setCartOpen(true)} />
        <ProductModal
          product={modalProduct}
          quantity={modalQuantity}
          onQuantityChange={(quantity) => setModalQuantity(Math.min(20, quantity))}
          onClose={() => setModalProduct(null)}
          onAdd={addToCart}
        />
        <CartDrawer
          open={cartOpen}
          cart={cart}
          productCatalog={productCatalog}
          total={cartTotal}
          customerName={customerName}
          phone={phone}
          deliveryType={deliveryType}
          deliveryAddress={deliveryAddress}
          comment={comment}
          privacyConsent={privacyConsent}
          addressError={addressError}
          addressInputRef={addressInputRef}
          checkoutDisabled={!catalogReady || !authReady || !customerUser?.id}
          customerAuthenticated={Boolean(customerUser?.id)}
          customerEmail={customerUser?.email || ''}
          checkoutBusy={checkoutBusy}
          checkoutError={checkoutError}
          checkoutResult={checkoutResult}
          onClose={() => setCartOpen(false)}
          onCustomerLogin={() => {
            setCartOpen(false)
            navigate('/mis-pedidos')
          }}
          onCustomerNameChange={setCustomerName}
          onPhoneChange={setPhone}
          onQuantityChange={changeCartQuantity}
          onRemove={removeFromCart}
          onDeliveryChange={changeDeliveryType}
          onAddressChange={(value) => {
            setDeliveryAddress(value)
            if (value.trim()) setAddressError(false)
          }}
          onCommentChange={setComment}
          onPrivacyConsentChange={setPrivacyConsent}
          onCheckout={handleCheckout}
        />
      </>}
      <Toast message={toastMessage} />
    </>
  )
}

export default App
