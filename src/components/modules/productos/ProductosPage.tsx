import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency, generateSKU } from '@/lib/utils'
import type { Producto, Categoria } from '@/types/database'
import { Modal } from '@/components/ui/Modal'
import { SearchInput } from '@/components/ui/SearchInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { Package, Plus, Edit2, AlertTriangle, Loader2, TrendingUp } from 'lucide-react'
import toast from 'react-hot-toast'

interface ProductoConCat extends Producto {
  categoria: Categoria | null
}

export function ProductosPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'

  const [productos, setProductos] = useState<ProductoConCat[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [selected, setSelected] = useState<ProductoConCat | null>(null)
  const [filterBajoStock, setFilterBajoStock] = useState(false)

  const fetchProductos = useCallback(async (q = '') => {
    setLoading(true)
    try {
      let query = supabase
        .from('productos')
        .select('*, categoria:categorias(*)')
        .eq('activo', true)
        .order('nombre')

      if (q) {
        query = query.or(`nombre.ilike.%${q}%,sku.ilike.%${q}%`)
      }

      const { data, error } = await query
      if (error) throw error
      setProductos((data as unknown as ProductoConCat[]) ?? [])
    } catch {
      toast.error('Error cargando productos')
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchCategorias = useCallback(async () => {
    const { data } = await supabase.from('categorias').select('*').order('nombre')
    setCategorias(data ?? [])
  }, [])

  useEffect(() => { fetchProductos(); fetchCategorias() }, [fetchProductos, fetchCategorias])

  const handleSearch = (q: string) => {
    setSearch(q)
    fetchProductos(q)
  }

  const filtered = filterBajoStock ? productos.filter(p => p.stock <= p.stock_minimo) : productos
  const bajoStockCount = productos.filter(p => p.stock <= p.stock_minimo).length

  const openEdit = (p: ProductoConCat) => { setSelected(p); setModalOpen(true) }
  const openNew = () => { setSelected(null); setModalOpen(true) }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Productos</h1>
          <p className="page-subtitle">{productos.length} activos</p>
        </div>
        {isAdmin && (
          <button onClick={openNew} className="btn-primary">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nuevo producto</span>
            <span className="sm:hidden">Nuevo</span>
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <SearchInput value={search} onChange={handleSearch} placeholder="Buscar por nombre o SKU..." className="flex-1" />
        <button
          onClick={() => setFilterBajoStock(!filterBajoStock)}
          className={`btn-secondary whitespace-nowrap flex-shrink-0 ${filterBajoStock ? 'ring-1 ring-amber-400 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400' : ''}`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span className="hidden sm:inline">Bajo stock</span>
          {bajoStockCount > 0 && <span className="badge bg-amber-200 text-amber-800 dark:bg-amber-800 dark:text-amber-200 ml-0.5">{bajoStockCount}</span>}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No hay productos"
          description={search ? 'Prueba otros términos' : 'Agrega tu primer producto'}
          action={isAdmin && !search ? { label: 'Crear producto', onClick: openNew } : undefined}
        />
      ) : (
        <div className="card overflow-hidden">
          {/* Table Header - Desktop */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-5 py-3 bg-surface-50 dark:bg-surface-900 border-b border-surface-200 dark:border-surface-800 text-xs font-medium text-surface-500 uppercase tracking-wide">
            <div className="col-span-4">Producto</div>
            <div className="col-span-2">Categoría</div>
            <div className="col-span-2 text-right">Precio</div>
            <div className="col-span-2 text-right">Costo</div>
            <div className="col-span-1 text-center">Stock</div>
            {isAdmin && <div className="col-span-1" />}
          </div>

          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {filtered.map(p => {
              const lowStock = p.stock <= p.stock_minimo
              const margen = p.precio > 0 ? ((p.precio - p.costo) / p.precio * 100).toFixed(0) : '0'
              return (
                <div key={p.id} className={`group flex sm:grid sm:grid-cols-12 sm:gap-4 items-center px-4 sm:px-5 py-3.5 hover:bg-surface-50 dark:hover:bg-surface-900/50 transition-colors ${lowStock ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}`}>
                  {/* Name */}
                  <div className="flex-1 sm:col-span-4 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-surface-900 dark:text-surface-100 truncate">{p.nombre}</span>
                      {lowStock && <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" title="Stock bajo" />}
                    </div>
                    <span className="text-xs font-mono text-surface-400">{p.sku}</span>
                  </div>
                  {/* Category - desktop only */}
                  <div className="hidden sm:block col-span-2 text-sm text-surface-500">{p.categoria?.nombre ?? '—'}</div>
                  {/* Price */}
                  <div className="hidden sm:block col-span-2 text-right">
                    <p className="text-sm font-semibold text-surface-900 dark:text-surface-100">{formatCurrency(p.precio)}</p>
                    <p className="text-xs text-green-600 dark:text-green-400 flex items-center justify-end gap-0.5">
                      <TrendingUp className="w-2.5 h-2.5" />{margen}%
                    </p>
                  </div>
                  {/* Cost */}
                  <div className="hidden sm:block col-span-2 text-right text-sm text-surface-500">{formatCurrency(p.costo)}</div>
                  {/* Stock */}
                  <div className="sm:col-span-1 text-center text-sm flex-shrink-0 ml-3 sm:ml-0">
                    <span className={`font-bold ${lowStock ? 'text-amber-600 dark:text-amber-400' : 'text-surface-800 dark:text-surface-200'}`}>{p.stock}</span>
                    <span className="text-surface-300 text-xs">/{p.stock_minimo}</span>
                  </div>
                  {/* Actions */}
                  {isAdmin && (
                    <div className="sm:col-span-1 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(p)} className="btn-ghost p-1.5">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {isAdmin && (
        <ProductoFormModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          producto={selected}
          categorias={categorias}
          onSaved={() => { setModalOpen(false); fetchProductos(search) }}
        />
      )}
    </div>
  )
}

function ProductoFormModal({ open, onClose, producto, categorias, onSaved }: {
  open: boolean; onClose: () => void; producto: ProductoConCat | null; categorias: Categoria[]; onSaved: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    nombre: '', categoria_id: '', precio: '', costo: '', stock: '', stock_minimo: '5', sku: '',
  })

  useEffect(() => {
    if (open) {
      setForm({
        nombre: producto?.nombre ?? '',
        categoria_id: producto?.categoria_id ?? '',
        precio: producto?.precio?.toString() ?? '',
        costo: producto?.costo?.toString() ?? '',
        stock: producto?.stock?.toString() ?? '',
        stock_minimo: producto?.stock_minimo?.toString() ?? '5',
        sku: producto?.sku ?? '',
      })
    }
  }, [open, producto])

  const autoSKU = () => {
    if (form.nombre && form.categoria_id) {
      const cat = categorias.find(c => c.id === form.categoria_id)
      setForm(f => ({ ...f, sku: generateSKU(f.nombre, cat?.nombre ?? 'XX') }))
    }
  }

  const margen = form.precio && form.costo
    ? (((Number(form.precio) - Number(form.costo)) / Number(form.precio)) * 100).toFixed(1)
    : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        nombre: form.nombre,
        categoria_id: form.categoria_id || null,
        precio: Number(form.precio),
        costo: Number(form.costo),
        stock: Number(form.stock),
        stock_minimo: Number(form.stock_minimo),
        sku: form.sku,
      }

      if (producto) {
        const { error } = await supabase.from('productos').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', producto.id)
        if (error) throw error
        toast.success('Producto actualizado')
      } else {
        const { error } = await supabase.from('productos').insert(payload)
        if (error) throw error
        toast.success('Producto creado')
      }
      onSaved()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al guardar'
      toast.error(msg.includes('sku') ? 'El SKU ya existe' : msg)
    } finally {
      setSaving(false)
    }
  }

  const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div><label className="label">{label}</label>{children}</div>
  )

  return (
    <Modal open={open} onClose={onClose} title={producto ? 'Editar producto' : 'Nuevo producto'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nombre *">
          <input className="input" required value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Filtro de aire Honda CB190" />
        </Field>

        <Field label="Categoría">
          <select className="input" value={form.categoria_id} onChange={e => setForm(f => ({ ...f, categoria_id: e.target.value }))}>
            <option value="">Sin categoría</option>
            {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Field>

        <Field label="SKU *">
          <div className="flex gap-2">
            <input className="input flex-1" required value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} placeholder="FIL-AIR-A3X" />
            <button type="button" onClick={autoSKU} className="btn-secondary flex-shrink-0 text-xs">Auto</button>
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio venta *">
            <input className="input" type="number" required min="0" value={form.precio} onChange={e => setForm(f => ({ ...f, precio: e.target.value }))} placeholder="45000" />
          </Field>
          <Field label="Costo *">
            <input className="input" type="number" required min="0" value={form.costo} onChange={e => setForm(f => ({ ...f, costo: e.target.value }))} placeholder="28000" />
          </Field>
        </div>

        {margen && (
          <div className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg ${Number(margen) >= 20 ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'}`}>
            <TrendingUp className="w-3.5 h-3.5" />
            Margen de ganancia: <strong>{margen}%</strong>
            {Number(margen) < 20 && <span className="ml-1 text-xs">(bajo)</span>}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Stock actual *">
            <input className="input" type="number" required min="0" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="50" />
          </Field>
          <Field label="Stock mínimo">
            <input className="input" type="number" min="0" value={form.stock_minimo} onChange={e => setForm(f => ({ ...f, stock_minimo: e.target.value }))} placeholder="5" />
          </Field>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancelar</button>
          <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {producto ? 'Guardar' : 'Crear producto'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
