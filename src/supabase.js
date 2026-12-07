import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey)
  : null

export const isSupabaseConfigured = Boolean(supabase)

function throwIfError(error) {
  if (error) throw new Error(error.message)
}

function mapProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: Number(row.price),
    image: row.image_url,
    description: row.description || '',
    details: row.details || '',
    ingredients: row.ingredients || '',
    origin: row.origin || '',
    isPromotion: row.is_promotion,
    tag: row.promo_tag || '',
    title: row.promo_title || row.name,
    previousPrice: row.previous_price == null ? null : Number(row.previous_price),
    requiresConfiguration: row.requires_configuration,
    active: row.active,
  }
}

export async function fetchProducts() {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data, error } = await supabase.from('products').select('*').order('name')
  throwIfError(error)
  return data.map(mapProduct)
}

export async function createOrder({ customerName, phone, deliveryType, address, comment, items }) {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data, error } = await supabase.rpc('create_order', {
    p_customer_name: customerName,
    p_phone: phone,
    p_delivery_type: deliveryType,
    p_address: address || null,
    p_comment: comment || null,
    p_items: items.map(({ productId, quantity }) => ({
      product_id: productId,
      quantity,
    })),
  })
  throwIfError(error)
  if (!data?.id || typeof data.number !== 'string' || !Array.isArray(data.items)) {
    throw new Error('El servidor no devolvió la confirmación esperada del pedido')
  }
  return data
}

export async function fetchOrders() {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(id, product_name, quantity, unit_price, line_total)')
    .order('created_at', { ascending: false })
  throwIfError(error)
  return data
}

export async function fetchCustomerOrders() {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  throwIfError(userError)
  if (!user?.id) throw new Error('Inicia sesión para consultar tus pedidos')

  const { data, error } = await supabase
    .from('orders')
    .select('id, number, customer_name, delivery_type, address, comment, status, total, created_at, order_items(id, product_name, quantity, unit_price, line_total)')
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })
  throwIfError(error)
  return data
}

export async function updateOrder(id, changes) {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { data, error } = await supabase
    .from('orders')
    .update(changes)
    .eq('id', id)
    .select('id')
    .single()
  throwIfError(error)
  return data
}

export async function setOrderActive(id, active) {
  if (!supabase) throw new Error('Supabase no está configurado')
  const { error } = await supabase.rpc('set_order_active', {
    p_order_id: id,
    p_active: active,
  })
  throwIfError(error)
}

export async function saveProduct(product) {
  if (!supabase) throw new Error('Supabase no está configurado')
  const values = {
    name: product.name.trim(),
    category: product.category.trim(),
    price: Number(product.price),
    image_url: product.image.trim(),
    description: product.description.trim() || null,
    is_promotion: product.isPromotion,
    promo_tag: product.tag.trim() || null,
    promo_title: product.title.trim() || null,
    previous_price: product.previousPrice === '' ? null : Number(product.previousPrice),
    active: product.active,
  }

  const query = product.id
    ? supabase.from('products').update(values).eq('id', product.id)
    : supabase.from('products').insert(values)
  const { data, error } = await query.select('*').single()
  throwIfError(error)
  return mapProduct(data)
}
