import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { formatDate, getWhatsAppUrl, ETIQUETAS_CLIENTE, debounce } from '@/lib/utils'
import type { Cliente } from '@/types/database'
import { Modal } from '@/components/ui/Modal'
import { SearchInput } from '@/components/ui/SearchInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Badge'
import { Users, Plus, MessageCircle, Edit2, Phone, MapPin, Bike, ChevronRight, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

export function ClientesPage() {
  const { user } = useAuthStore()
  const isAdmin = user?.role === 'admin'

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [selected, setSelected] = useState<Cliente | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const fetchClientes = useCallback(async (q = '') => {
    setLoading(true)
    try {
      let query = supabase
        .from('clientes')
        .select('*')
        .order('created_at', { ascending: false })

      if (!isAdmin) {
        query = query.eq('creado_por', user!.id)
      }

      if (q) {
        query = query.or(`nombre.ilike.%${q}%,telefono.ilike.%${q}%,ciudad.ilike.%${q}%`)
      }

      const { data, error } = await query
      if (error) throw error
      setClientes(data ?? [])
    } catch (e) {
      toast.error('Error cargando clientes')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, user])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const debouncedSearch = useCallback(debounce((q: string) => fetchClientes(q), 300), [fetchClientes])

  useEffect(() => { fetchClientes() }, [fetchClientes])
  useEffect(() => { debouncedSearch(search) }, [search, debouncedSearch])

  const openEdit = (c: Cliente) => { setSelected(c); setModalOpen(true) }
  const openNew = () => { setSelected(null); setModalOpen(true) }
  const openDetail = (c: Cliente) => { setSelected(c); setDetailOpen(true) }

  const handleSaved = () => {
    setModalOpen(false)
    fetchClientes(search)
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Clientes</h1>
          <p className="page-subtitle">{clientes.length} registros</p>
        </div>
        <button onClick={openNew} className="btn-primary">
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Nuevo cliente</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      {/* Search */}
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por nombre, teléfono o ciudad..."
      />

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
        </div>
      ) : clientes.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No hay clientes"
          description={search ? 'Prueba con otros términos de búsqueda' : 'Crea tu primer cliente'}
          action={!search ? { label: 'Crear cliente', onClick: openNew } : undefined}
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {clientes.map(c => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-50 dark:hover:bg-surface-900/50 transition-colors cursor-pointer group">
                <div
                  className="flex-1 min-w-0"
                  onClick={() => openDetail(c)}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm text-surface-900 dark:text-surface-100">{c.nombre}</span>
                    {c.etiquetas?.map(e => <Badge key={e} label={e} type="etiqueta" />)}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-surface-400 flex-wrap">
                    <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{c.telefono}</span>
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{c.ciudad}</span>
                    {c.tipo_moto && <span className="flex items-center gap-1"><Bike className="w-3 h-3" />{c.tipo_moto}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={getWhatsAppUrl(c.telefono)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ghost p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-950/30"
                    onClick={e => e.stopPropagation()}
                    title="Abrir WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                  <button
                    className="btn-ghost p-2"
                    onClick={(e) => { e.stopPropagation(); openEdit(c) }}
                    title="Editar"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
                <ChevronRight className="w-4 h-4 text-surface-300 lg:hidden flex-shrink-0" onClick={() => openDetail(c)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Form Modal */}
      <ClienteFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        cliente={selected}
        onSaved={handleSaved}
      />

      {/* Detail Modal */}
      {selected && (
        <ClienteDetailModal
          open={detailOpen}
          onClose={() => setDetailOpen(false)}
          cliente={selected}
          onEdit={() => { setDetailOpen(false); setModalOpen(true) }}
        />
      )}
    </div>
  )
}

// ---- Form Modal ----
function ClienteFormModal({
  open, onClose, cliente, onSaved
}: {
  open: boolean
  onClose: () => void
  cliente: Cliente | null
  onSaved: () => void
}) {
  const { user } = useAuthStore()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    nombre: '',
    telefono: '',
    ciudad: '',
    tipo_moto: '',
    etiquetas: [] as string[],
    notas: '',
  })

  useEffect(() => {
    if (open) {
      setForm({
        nombre: cliente?.nombre ?? '',
        telefono: cliente?.telefono ?? '',
        ciudad: cliente?.ciudad ?? '',
        tipo_moto: cliente?.tipo_moto ?? '',
        etiquetas: cliente?.etiquetas ?? [],
        notas: cliente?.notas ?? '',
      })
    }
  }, [open, cliente])

  const toggleEtiqueta = (e: string) => {
    setForm(f => ({
      ...f,
      etiquetas: f.etiquetas.includes(e) ? f.etiquetas.filter(x => x !== e) : [...f.etiquetas, e]
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (cliente) {
        const { error } = await supabase.from('clientes').update({
          ...form,
          updated_at: new Date().toISOString()
        }).eq('id', cliente.id)
        if (error) throw error
        toast.success('Cliente actualizado')
      } else {
        const { error } = await supabase.from('clientes').insert({
          ...form,
          creado_por: user!.id,
        })
        if (error) throw error
        toast.success('Cliente creado')
      }
      onSaved()
    } catch {
      toast.error('Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={cliente ? 'Editar cliente' : 'Nuevo cliente'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label">Nombre completo *</label>
            <input className="input" required value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} placeholder="Juan Pérez" />
          </div>
          <div>
            <label className="label">Teléfono *</label>
            <input className="input" required value={form.telefono} onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))} placeholder="3001234567" />
          </div>
          <div>
            <label className="label">Ciudad *</label>
            <input className="input" required value={form.ciudad} onChange={e => setForm(f => ({ ...f, ciudad: e.target.value }))} placeholder="Bogotá" />
          </div>
          <div className="col-span-2">
            <label className="label">Tipo de moto</label>
            <input className="input" value={form.tipo_moto} onChange={e => setForm(f => ({ ...f, tipo_moto: e.target.value }))} placeholder="Honda CB190, Yamaha YBR..." />
          </div>
        </div>

        <div>
          <label className="label">Etiquetas</label>
          <div className="flex flex-wrap gap-2">
            {ETIQUETAS_CLIENTE.map(e => (
              <button
                key={e}
                type="button"
                onClick={() => toggleEtiqueta(e)}
                className={`badge cursor-pointer transition-all ${form.etiquetas.includes(e)
                  ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 ring-1 ring-brand-400'
                  : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Notas internas</label>
          <textarea
            className="input resize-none"
            rows={3}
            value={form.notas}
            onChange={e => setForm(f => ({ ...f, notas: e.target.value }))}
            placeholder="Observaciones, preferencias, historial..."
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancelar</button>
          <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {cliente ? 'Guardar cambios' : 'Crear cliente'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ---- Detail Modal ----
function ClienteDetailModal({ open, onClose, cliente, onEdit }: {
  open: boolean; onClose: () => void; cliente: Cliente; onEdit: () => void
}) {
  const [pedidos, setPedidos] = useState<{ id: string; numero: number; total: number; estado: string; created_at: string }[]>([])

  useEffect(() => {
    if (open) {
      supabase.from('pedidos').select('id, numero, total, estado, created_at')
        .eq('cliente_id', cliente.id).order('created_at', { ascending: false }).limit(10)
        .then(({ data }) => setPedidos(data ?? []))
    }
  }, [open, cliente.id])

  const totalCompras = pedidos.filter(p => ['pagado', 'entregado'].includes(p.estado)).reduce((s, p) => s + p.total, 0)

  return (
    <Modal open={open} onClose={onClose} title="Detalle del cliente" size="lg">
      <div className="space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-semibold text-surface-900 dark:text-surface-50">{cliente.nombre}</h3>
            <div className="flex gap-1.5 mt-1.5 flex-wrap">
              {cliente.etiquetas?.map(e => <Badge key={e} label={e} type="etiqueta" />)}
            </div>
          </div>
          <button onClick={onEdit} className="btn-secondary">
            <Edit2 className="w-3.5 h-3.5" /> Editar
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
            <p className="text-surface-400 text-xs mb-0.5">Teléfono</p>
            <div className="flex items-center gap-2">
              <p className="font-medium text-surface-800 dark:text-surface-200">{cliente.telefono}</p>
              <a href={getWhatsAppUrl(cliente.telefono)} target="_blank" rel="noopener noreferrer"
                className="text-green-600 hover:text-green-700">
                <MessageCircle className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
            <p className="text-surface-400 text-xs mb-0.5">Ciudad</p>
            <p className="font-medium text-surface-800 dark:text-surface-200">{cliente.ciudad}</p>
          </div>
          {cliente.tipo_moto && (
            <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
              <p className="text-surface-400 text-xs mb-0.5">Tipo de moto</p>
              <p className="font-medium text-surface-800 dark:text-surface-200">{cliente.tipo_moto}</p>
            </div>
          )}
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3">
            <p className="text-surface-400 text-xs mb-0.5">Total compras</p>
            <p className="font-bold text-brand-600 dark:text-brand-400">{new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(totalCompras)}</p>
          </div>
        </div>

        {cliente.notas && (
          <div className="bg-surface-50 dark:bg-surface-800 rounded-lg p-3 text-sm text-surface-600 dark:text-surface-300">
            <p className="text-xs text-surface-400 mb-1">Notas</p>
            {cliente.notas}
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Historial de pedidos ({pedidos.length})</p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {pedidos.length === 0 ? (
              <p className="text-sm text-surface-400 text-center py-4">Sin pedidos registrados</p>
            ) : pedidos.map(p => (
              <div key={p.id} className="flex items-center justify-between text-sm bg-surface-50 dark:bg-surface-800 px-3 py-2 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-surface-400">#{p.numero}</span>
                  <Badge label={p.estado} type="estado" />
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-surface-400">{formatDate(p.created_at)}</span>
                  <span className="font-semibold text-surface-800 dark:text-surface-200">
                    {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(p.total)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-surface-400">Cliente desde {formatDate(cliente.created_at)}</p>
      </div>
    </Modal>
  )
}
