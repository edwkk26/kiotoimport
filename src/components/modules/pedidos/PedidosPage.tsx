import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency, formatDate, ESTADOS_PEDIDO, METODOS_PAGO, ESTADO_COLORS, debounce } from '@/lib/utils'
import type { Cliente, Producto } from '@/types/database'
import { Modal } from '@/components/ui/Modal'
import { SearchInput } from '@/components/ui/SearchInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { ShoppingCart, Plus, ChevronDown, Trash2, Loader2, Search, X } from 'lucide-react'
import toast from 'react-hot-toast'

type EstadoPedido = 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado'

interface PedidoRow {
  id: string
  numero: number
  estado: EstadoPedido
  metodo_pago: string
  total: number
  notas: string | null
  created_at: string
  clientes: { nombre: string; telefono: string } | null
  profiles: { full_name: string } | null
  items: { cantidad: number; precio_unitario: number; subtotal: number; productos: { nombre: string; sku: string } | null }[]
}

interface CartItem {
  producto: Producto
  cantidad: number
  precio_unitario: number
}

export function PedidosPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'

  const [pedidos, setPedidos] = useState<PedidoRow[]>([])
  const [search, setSearch] = useState('')
  const [filterEstado, setFilterEstado] = useState<EstadoPedido | ''>('')
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [selected, setSelected] = useState<PedidoRow | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const fetchPedidos = useCallback(async (q = '') => {
    setLoading(true)
    try {
      let query = supabase
        .from('pedidos')
        .select(`
          id, numero, estado, metodo_pago, total, notas, created_at,
          clientes:cliente_id (nombre, telefono),
          profiles:vendedor_id (full_name),
          items:items_pedido (cantidad, precio_unitario, subtotal, productos:producto_id (nombre, sku))
        `)
        .order('created_at', { ascending: false })

      if (!isAdmin) query = query.eq('vendedor_id', user!.id)
      if (filterEstado) query = query.eq('estado', filterEstado)
      if (q) {
        // We filter client-side for simplicity with joined data
      }

      const { data, error } = await query.limit(100)
      if (error) throw error

      let result = (data as unknown as PedidoRow[]) ?? []
      if (q) {
        result = result.filter(p =>
          p.clientes?.nombre.toLowerCase().includes(q.toLowerCase()) ||
          String(p.numero).includes(q)
        )
      }
      setPedidos(result)
    } catch {
      toast.error('Error cargando pedidos')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, user, filterEstado])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSearch = useCallback(debounce((q: string) => fetchPedidos(q), 300), [fetchPedidos])

  useEffect(() => { fetchPedidos() }, [fetchPedidos])
  useEffect(() => { debouncedSearch(search) }, [search, debouncedSearch])

  const updateEstado = async (pedidoId: string, estado: EstadoPedido) => {
    setUpdatingId(pedidoId)
    try {
      const { error } = await supabase
        .from('pedidos')
        .update({ estado, updated_at: new Date().toISOString() })
        .eq('id', pedidoId)
      if (error) throw error
      setPedidos(ps => ps.map(p => p.id === pedidoId ? { ...p, estado } : p))
      toast.success(`Pedido marcado como ${estado}`)
    } catch {
      toast.error('Error actualizando estado')
    } finally {
      setUpdatingId(null)
    }
  }

  const openDetail = (p: PedidoRow) => { setSelected(p); setDetailOpen(true) }

  const NEXT_ESTADO: Record<string, EstadoPedido | null> = {
    pendiente: 'pagado',
    pagado: 'enviado',
    enviado: 'entregado',
    entregado: null,
    cancelado: null,
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Pedidos</h1>
          <p className="page-subtitle">{pedidos.length} registros</p>
        </div>
        <button onClick={() => { setModalOpen(true) }} className="btn-primary">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Nuevo pedido</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <SearchInput value={search} onChange={setSearch} placeholder="Cliente o # pedido..." className="flex-1 min-w-48" />
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            onClick={() => setFilterEstado('')}
            className={`btn-secondary text-xs whitespace-nowrap ${!filterEstado ? 'ring-1 ring-brand-400 bg-brand-50 dark:bg-brand-900/20 text-brand-700' : ''}`}
          >Todos</button>
          {ESTADOS_PEDIDO.map(e => (
            <button
              key={e}
              onClick={() => setFilterEstado(e)}
              className={`text-xs px-3 py-2 rounded-lg border transition-all whitespace-nowrap font-medium
                ${filterEstado === e ? ESTADO_COLORS[e] + ' border-transparent' : 'bg-white dark:bg-surface-900 border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400'}`}
            >{e.charAt(0).toUpperCase() + e.slice(1)}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
      ) : pedidos.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No hay pedidos"
          description={search || filterEstado ? 'Prueba otros filtros' : 'Crea tu primer pedido'}
          action={!search && !filterEstado ? { label: 'Crear pedido', onClick: () => setModalOpen(true) } : undefined}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {pedidos.map(p => {
              const nextEstado = NEXT_ESTADO[p.estado]
              const isUpdating = updatingId === p.id
              return (
                <div key={p.id} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-50 dark:hover:bg-surface-900/50 transition-colors group">
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => openDetail(p)}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono text-surface-400">#{p.numero}</span>
                      <span className="text-sm font-medium text-surface-900 dark:text-surface-100">
                        {p.clientes?.nombre ?? 'Sin cliente'}
                      </span>
                      <Badge label={p.estado} type="estado" />
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-surface-400">
                      <span>{formatDate(p.created_at)}</span>
                      <span>{p.metodo_pago}</span>
                      {isAdmin && p.profiles && <span>· {p.profiles.full_name}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-sm font-bold text-surface-900 dark:text-surface-100">{formatCurrency(p.total)}</span>

                    {nextEstado && (
                      <button
                        onClick={() => updateEstado(p.id, nextEstado)}
                        disabled={isUpdating}
                        className="btn-secondary text-xs hidden sm:flex"
                        title={`Marcar como ${nextEstado}`}
                      >
                        {isUpdating ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                        → {nextEstado}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <PedidoFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => { setModalOpen(false); fetchPedidos(search) }}
      />

      {selected && (
        <PedidoDetailModal
          open={detailOpen}
          onClose={() => setDetailOpen(false)}
          pedido={selected}
          onUpdateEstado={(estado) => {
            updateEstado(selected.id, estado as EstadoPedido)
            setSelected(s => s ? { ...s, estado: estado as EstadoPedido } : s)
          }}
        />
      )}
    </div>
  )
}

// ---- Pedido Form Modal ----
function PedidoFormModal({ open, onClose, onSaved }: {
  open: boolean; onClose: () => void; onSaved: () => void
}) {
  const { user } = useAuthStore()
  const [saving, setSaving] = useState(false)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [clienteSearch, setClienteSearch] = useState('')
  const [productoSearch, setProductoSearch] = useState('')
  const [productos, setProductos] = useState<Producto[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [form, setForm] = useState({
    cliente_id: '',
    metodo_pago: 'efectivo',
    descuento: '0',
    notas: '',
  })

  useEffect(() => {
    if (open) {
      setCart([])
      setForm({ cliente_id: '', metodo_pago: 'efectivo', descuento: '0', notas: '' })
      setClienteSearch('')
      setProductoSearch('')
    }
  }, [open])

  const searchClientes = useCallback(
    debounce(async (q: string) => {
      if (!q) { setClientes([]); return }
      const { data } = await supabase.from('clientes').select('*').ilike('nombre', `%${q}%`).limit(5)
      setClientes(data ?? [])
    }, 300),
    []
  )

  const searchProductos = useCallback(
    debounce(async (q: string) => {
      if (!q) { setProductos([]); return }
      const { data } = await supabase.from('productos').select('*').eq('activo', true)
        .or(`nombre.ilike.%${q}%,sku.ilike.%${q}%`).limit(8)
      setProductos(data ?? [])
    }, 300),
    []
  )

  useEffect(() => { searchClientes(clienteSearch) }, [clienteSearch, searchClientes])
  useEffect(() => { searchProductos(productoSearch) }, [productoSearch, searchProductos])

  const addToCart = (p: Producto) => {
    setCart(c => {
      const existing = c.find(i => i.producto.id === p.id)
      if (existing) return c.map(i => i.producto.id === p.id ? { ...i, cantidad: i.cantidad + 1 } : i)
      return [...c, { producto: p, cantidad: 1, precio_unitario: p.precio }]
    })
    setProductoSearch('')
    setProductos([])
  }

  const removeFromCart = (id: string) => setCart(c => c.filter(i => i.producto.id !== id))

  const updateCantidad = (id: string, cantidad: number) => {
    if (cantidad < 1) return
    setCart(c => c.map(i => i.producto.id === id ? { ...i, cantidad } : i))
  }

  const subtotal = cart.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0)
  const descuento = Number(form.descuento) || 0
  const total = Math.max(0, subtotal - descuento)

  const selectedCliente = clientes.find(c => c.id === form.cliente_id)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.cliente_id) { toast.error('Selecciona un cliente'); return }
    if (cart.length === 0) { toast.error('Agrega al menos un producto'); return }

    setSaving(true)
    try {
      // Check stock
      for (const item of cart) {
        if (item.cantidad > item.producto.stock) {
          toast.error(`Stock insuficiente para ${item.producto.nombre} (disponible: ${item.producto.stock})`)
          setSaving(false)
          return
        }
      }

      // Create order
      const { data: pedido, error: pedidoError } = await supabase
        .from('pedidos')
        .insert({
          cliente_id: form.cliente_id,
          vendedor_id: user!.id,
          estado: 'pendiente',
          metodo_pago: form.metodo_pago,
          subtotal,
          descuento,
          total,
          notas: form.notas || null,
        })
        .select()
        .single()

      if (pedidoError) throw pedidoError

      // Insert items
      const items = cart.map(i => ({
        pedido_id: pedido.id,
        producto_id: i.producto.id,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
        subtotal: i.cantidad * i.precio_unitario,
      }))

      const { error: itemsError } = await supabase.from('items_pedido').insert(items)
      if (itemsError) throw itemsError

      // Update stock via RPC or manual update
      for (const item of cart) {
        await supabase
          .from('productos')
          .update({ stock: item.producto.stock - item.cantidad, updated_at: new Date().toISOString() })
          .eq('id', item.producto.id)

        await supabase.from('movimientos_inventario').insert({
          producto_id: item.producto.id,
          tipo: 'salida',
          cantidad: item.cantidad,
          motivo: `Pedido #${pedido.numero}`,
          pedido_id: pedido.id,
          usuario_id: user!.id,
        })
      }

      toast.success('Pedido creado exitosamente')
      onSaved()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear pedido'
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nuevo pedido" size="xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Cliente */}
        <div>
          <label className="label">Cliente *</label>
          {selectedCliente ? (
            <div className="flex items-center justify-between bg-brand-50 dark:bg-brand-900/20 rounded-lg px-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-brand-800 dark:text-brand-200">{selectedCliente.nombre}</p>
                <p className="text-xs text-brand-600 dark:text-brand-400">{selectedCliente.telefono}</p>
              </div>
              <button type="button" onClick={() => setForm(f => ({ ...f, cliente_id: '' }))} className="text-brand-500 hover:text-brand-700">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
              <input
                className="input pl-9"
                placeholder="Buscar cliente..."
                value={clienteSearch}
                onChange={e => setClienteSearch(e.target.value)}
              />
              {clientes.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg shadow-card-lg z-10 overflow-hidden">
                  {clientes.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setForm(f => ({ ...f, cliente_id: c.id })); setClienteSearch(''); setClientes([]) }}
                      className="w-full text-left px-4 py-2.5 hover:bg-surface-50 dark:hover:bg-surface-800 text-sm"
                    >
                      <p className="font-medium text-surface-900 dark:text-surface-100">{c.nombre}</p>
                      <p className="text-xs text-surface-400">{c.telefono} · {c.ciudad}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Products search */}
        <div>
          <label className="label">Agregar productos</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
            <input
              className="input pl-9"
              placeholder="Buscar por nombre o SKU..."
              value={productoSearch}
              onChange={e => setProductoSearch(e.target.value)}
            />
            {productos.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg shadow-card-lg z-10 overflow-hidden">
                {productos.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    className="w-full text-left px-4 py-2.5 hover:bg-surface-50 dark:hover:bg-surface-800 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-surface-900 dark:text-surface-100">{p.nombre}</p>
                      <p className="text-xs text-surface-400 font-mono">{p.sku} · Stock: {p.stock}</p>
                    </div>
                    <span className="text-sm font-semibold text-brand-600">{formatCurrency(p.precio)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cart */}
        {cart.length > 0 && (
          <div className="bg-surface-50 dark:bg-surface-800 rounded-xl overflow-hidden">
            <div className="divide-y divide-surface-200 dark:divide-surface-700">
              {cart.map(item => (
                <div key={item.producto.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-surface-800 dark:text-surface-200 truncate">{item.producto.nombre}</p>
                    <p className="text-xs text-surface-400 font-mono">{item.producto.sku}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button type="button" onClick={() => updateCantidad(item.producto.id, item.cantidad - 1)} className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-200 dark:bg-surface-700 text-surface-600 dark:text-surface-300 hover:bg-surface-300">−</button>
                    <span className="w-8 text-center text-sm font-semibold">{item.cantidad}</span>
                    <button type="button" onClick={() => updateCantidad(item.producto.id, item.cantidad + 1)} className="w-7 h-7 flex items-center justify-center rounded-full bg-surface-200 dark:bg-surface-700 text-surface-600 dark:text-surface-300 hover:bg-surface-300">+</button>
                  </div>
                  <span className="text-sm font-bold text-surface-900 dark:text-surface-100 w-20 text-right">
                    {formatCurrency(item.cantidad * item.precio_unitario)}
                  </span>
                  <button type="button" onClick={() => removeFromCart(item.producto.id)} className="text-surface-300 hover:text-red-500 ml-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-surface-200 dark:border-surface-700 space-y-1.5">
              <div className="flex justify-between text-sm text-surface-500">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <label className="text-sm text-surface-500">Descuento</label>
                <input
                  type="number"
                  min="0"
                  className="input w-28 text-right"
                  value={form.descuento}
                  onChange={e => setForm(f => ({ ...f, descuento: e.target.value }))}
                />
              </div>
              <div className="flex justify-between font-bold text-base pt-1 border-t border-surface-200 dark:border-surface-700">
                <span>Total</span>
                <span className="text-brand-600 dark:text-brand-400">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Método de pago</label>
            <select className="input" value={form.metodo_pago} onChange={e => setForm(f => ({ ...f, metodo_pago: e.target.value }))}>
              {METODOS_PAGO.map(m => <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Notas</label>
            <input className="input" value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} placeholder="Instrucciones de envío..." />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancelar</button>
          <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Crear pedido · {formatCurrency(total)}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---- Pedido Detail Modal ----
function PedidoDetailModal({ open, onClose, pedido, onUpdateEstado }: {
  open: boolean; onClose: () => void; pedido: PedidoRow; onUpdateEstado: (estado: string) => void
}) {
  return (
    <Modal open={open} onClose={onClose} title={`Pedido #${pedido.numero}`} size="lg">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Badge label={pedido.estado} type="estado" />
          <span className="text-sm text-surface-400">{formatDate(pedido.created_at)}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
            <p className="text-xs text-surface-400 mb-0.5">Cliente</p>
            <p className="font-medium text-surface-800 dark:text-surface-200">{pedido.clientes?.nombre}</p>
            <p className="text-xs text-surface-400">{pedido.clientes?.telefono}</p>
          </div>
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
            <p className="text-xs text-surface-400 mb-0.5">Pago</p>
            <p className="font-medium text-surface-800 dark:text-surface-200 capitalize">{pedido.metodo_pago}</p>
          </div>
        </div>

        <div className="bg-surface-50 dark:bg-surface-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-200 dark:border-surface-700">
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide">Productos</p>
          </div>
          {pedido.items?.map((item, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2.5 border-b border-surface-100 dark:border-surface-700 last:border-0">
              <div>
                <p className="text-sm font-medium text-surface-800 dark:text-surface-200">{item.productos?.nombre}</p>
                <p className="text-xs text-surface-400">{item.productos?.sku} · {item.cantidad} × {formatCurrency(item.precio_unitario)}</p>
              </div>
              <span className="text-sm font-semibold text-surface-800 dark:text-surface-200">{formatCurrency(item.subtotal)}</span>
            </div>
          ))}
          <div className="px-4 py-3 flex justify-between font-bold text-sm border-t border-surface-200 dark:border-surface-700">
            <span>Total</span>
            <span className="text-brand-600 dark:text-brand-400">{formatCurrency(pedido.total)}</span>
          </div>
        </div>

        {pedido.notas && (
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg px-4 py-3 text-sm text-surface-600 dark:text-surface-400">
            <p className="text-xs text-surface-400 mb-1">Notas</p>
            {pedido.notas}
          </div>
        )}

        {/* Quick state transitions */}
        {pedido.estado !== 'entregado' && pedido.estado !== 'cancelado' && (
          <div className="flex gap-2 flex-wrap">
            <p className="text-xs text-surface-400 w-full">Cambiar estado:</p>
            {ESTADOS_PEDIDO.filter(e => e !== pedido.estado).map(e => (
              <button
                key={e}
                onClick={() => onUpdateEstado(e)}
                className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-all capitalize ${ESTADO_COLORS[e]} border-transparent`}
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
