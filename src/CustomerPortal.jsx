import { useEffect, useState } from 'react'
import { fetchCustomerOrders, supabase } from './supabase'
import './staff.css'

const orderStatuses = {
  pending: 'Pendiente',
  preparing: 'Preparando',
  on_the_way: 'En camino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

export default function CustomerPortal({ onBack }) {
  const [user, setUser] = useState(null)
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabase))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ordersResult, setOrdersResult] = useState({ userId: null, orders: [] })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!supabase) return undefined

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
      setSessionLoading(false)
    })

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(`No se pudo recuperar la sesión: ${sessionError.message}`)
      setUser(data.session?.user || null)
      setSessionLoading(false)
    }).catch((sessionError) => {
      setError(`No se pudo recuperar la sesión: ${sessionError.message}`)
      setSessionLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return undefined

    let active = true
    fetchCustomerOrders().then((customerOrders) => {
      if (active) {
        setOrdersResult({ userId: user.id, orders: customerOrders })
        setError('')
      }
    }).catch((requestError) => {
      if (active) {
        setOrdersResult({ userId: user.id, orders: [] })
        setError(`No se pudieron cargar tus pedidos: ${requestError.message}`)
      }
    })

    return () => {
      active = false
    }
  }, [user])

  const ordersLoading = Boolean(user && ordersResult.userId !== user.id)
  const orders = ordersResult.userId === user?.id ? ordersResult.orders : []

  async function sendLink(event) {
    event?.preventDefault()
    if (!supabase) return

    const trimmedName = name.trim()
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedName || trimmedName.length > 160) {
      setError('Escribe tu nombre (máximo 160 caracteres).')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Escribe una dirección de correo válida.')
      return
    }

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const emailRedirectTo = new URL(
        `${import.meta.env.BASE_URL}mis-pedidos`,
        window.location.origin,
      ).toString()
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo,
          data: { full_name: trimmedName },
        },
      })
      if (otpError) throw otpError
      setEmail(trimmedEmail)
      setEmailSent(true)
      setNotice(`Enviamos un enlace de acceso a ${trimmedEmail}.`)
    } catch (requestError) {
      setError(`No se pudo enviar el enlace: ${requestError.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!supabase) return
    setError('')
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) {
      setError(`No se pudo cerrar sesión: ${signOutError.message}`)
      return
    }
    setUser(null)
    setEmailSent(false)
    setNotice('')
  }

  return (
    <section id="gestion" className="staff-page section">
      <div className="container">
        <button className="staff-back" type="button" onClick={onBack}>← Volver a Cochala Bistro</button>
        <p className="eyebrow">Cuenta de cliente</p>
        <h1>Mis pedidos</h1>
        <p className="staff-intro">Inicia sesión con el enlace que enviaremos a tu correo para consultar solo tus pedidos.</p>

        {error && <p className="staff-message error" role="alert">{error}</p>}
        {notice && <p className="staff-message" role="status">{notice}</p>}

        {!supabase ? (
          <p className="staff-message error" role="alert">Configura Supabase para crear tu cuenta y consultar tus pedidos.</p>
        ) : sessionLoading ? (
          <p role="status">Comprobando sesión…</p>
        ) : !user ? (
          !emailSent ? (
            <form className="staff-login" onSubmit={sendLink}>
              <label>Tu nombre
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength="160"
                  required
                />
              </label>
              <label>Tu correo electrónico
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@correo.com"
                  maxLength="254"
                  required
                />
              </label>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? 'Enviando enlace…' : 'Enviar enlace de acceso'}
              </button>
              <p>Abre el enlace que llegue a tu correo para verificar tu cuenta. El nombre no sirve como verificación.</p>
            </form>
          ) : (
            <div className="staff-login">
              <p>Revisa {email} y abre el enlace desde este mismo navegador. También revisa la carpeta de spam.</p>
              <button className="btn btn-light" type="button" onClick={() => {
                setEmailSent(false)
                setNotice('')
                setError('')
              }}>
                Cambiar correo
              </button>
              <button className="btn btn-primary" type="button" onClick={sendLink} disabled={busy}>
                {busy ? 'Reenviando…' : 'Reenviar enlace'}
              </button>
            </div>
          )
        ) : (
          <>
            <div className="staff-toolbar">
              <span>Cuenta: {user.user_metadata?.full_name || 'Cliente'} · {user.email}</span>
              <button className="btn btn-dark" type="button" onClick={signOut}>Cerrar sesión</button>
            </div>
            <h2>Historial de pedidos</h2>
            {ordersLoading ? (
              <p role="status">Cargando tus pedidos…</p>
            ) : orders.length === 0 ? (
              <p className="staff-card">Aún no tienes pedidos asociados a esta cuenta. Inicia sesión antes de registrar tu próximo pedido para que aparezca aquí.</p>
            ) : (
              <div className="staff-order-list">
                {orders.map((order) => (
                  <article className="staff-card staff-order" key={order.id}>
                    <div className="staff-order-heading">
                      <div>
                        <h3>Pedido #{order.number}</h3>
                        <p>{new Date(order.created_at).toLocaleString()}</p>
                      </div>
                      <strong>Bs. {Number(order.total).toFixed(2)}</strong>
                    </div>
                    <p><strong>Estado:</strong> {orderStatuses[order.status] || order.status}</p>
                    <p>{order.delivery_type === 'delivery' ? `Delivery: ${order.address}` : 'Recojo en el local'}</p>
                    {order.comment && <p>Comentario: {order.comment}</p>}
                    <ul>
                      {(order.order_items || []).map((item) => (
                        <li key={item.id}>
                          {item.quantity} × {item.product_name} · Bs. {Number(item.line_total).toFixed(2)}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
