import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/lib/utils'
import {
  TrendingUp, ShoppingCart, Users, Package,
  AlertTriangle, DollarSign, Clock, ArrowUpRight
} from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface Stats {
  ventas_hoy: number
  ventas_mes: number
  pedidos_pendientes: number
  clientes_nuevos_mes: number
  productos_bajo_stock: number
}

interface PedidoReciente {
  id: string
  numero: number
  cliente_nombre: string
  total: number
  estado: string
  created_at: string
}

interface ProductoBajoStock {
  id: string
  nombre: string
  sku: string
  stock: number
  stock_minimo: number
}

export function Dashboard() {
  const { user } = useAuthStore()
  const [stats, setStats] = useState<Stats | null>(null)
  const [pedidosRecientes, setPedidosRecientes] = useState<PedidoReciente[]>([])
  const [productosBajoStock, setProductosBajoStock] = useState<ProductoBajoStock[]>([])
  const [loading, setLoading] = useState(true)

  const today = format(new Date(), "EEEE d 'de' MMMM", { locale: es })

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const startOfMonth = new Date()
      startOfMonth.setDate(1)
      startOfMonth.setHours(0, 0, 0, 0)

      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)

      // Parallel queries
      const [
        { data: ventasHoy },
        { data: ventasMes },
        { data: pendientes },
        { data: clientesNuevos },
        { data: bajoStock },
        { data: recientes },
      ] = await Promise.all([
        supabase.from('pedidos')
          .select('total')
          .gte('created_at', startOfDay.toISOString())
          .eq('estado', 'pagado'),
        supabase.from('pedidos')
          .select('total')
          .gte('created_at', startOfMonth.toISOString())
          .in('estado', ['pagado', 'enviado', 'entregado']),
        supabase.from('pedidos').select('id', { count: 'exact' }).eq('estado', 'pendiente'),
        supabase.from('clientes').select('id', { count: 'exact' }).gte('created_at', startOfMonth.toISOString()),
        supabase.from('productos').select('id, nombre, sku, stock, stock_minimo').filter('stock', 'lte', 'stock_minimo').eq('activo', true).limit(5),
        supabase.from('pedidos')
          .select('id, numero, estado, total, created_at, clientes(nombre)')
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      const totalHoy = ventasHoy?.reduce((sum, p) => sum + p.total, 0) ?? 0
      const totalMes = ventasMes?.reduce((sum, p) => sum + p.total, 0) ?? 0

      setStats({
        ventas_hoy: totalHoy,
        ventas_mes: totalMes,
        pedidos_pendientes: pendientes?.length ?? 0,
        clientes_nuevos_mes: clientesNuevos?.length ?? 0,
        productos_bajo_stock: bajoStock?.length ?? 0,
      })

      setProductosBajoStock((bajoStock as unknown as ProductoBajoStock[]) ?? [])

      const recientesFormatted: PedidoReciente[] = (recientes ?? []).map((p: unknown) => {
        const pedido = p as { id: string; numero: number; estado: string; total: number; created_at: string; clientes: { nombre: string } | null }
        return {
          id: pedido.id,
          numero: pedido.numero,
          cliente_nombre: pedido.clientes?.nombre ?? 'Sin cliente',
          total: pedido.total,
          estado: pedido.estado,
          created_at: pedido.created_at,
        }
      })
      setPedidosRecientes(recientesFormatted)
    } finally {
      setLoading(false)
    }
  }

  const ESTADO_COLORS: Record<string, string> = {
    pendiente: 'text-amber-600',
    pagado: 'text-blue-600',
    enviado: 'text-purple-600',
    entregado: 'text-green-600',
    cancelado: 'text-red-600',
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-surface-200 dark:bg-surface-800 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card p-5 h-28" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title">Bienvenido, {user?.full_name?.split(' ')[0]} 👋</h1>
        <p className="page-subtitle capitalize">{today}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          icon={DollarSign}
          label="Ventas hoy"
          value={formatCurrency(stats?.ventas_hoy ?? 0)}
          iconColor="text-green-600"
          iconBg="bg-green-50 dark:bg-green-900/20"
        />
        <StatCard
          icon={TrendingUp}
          label="Ventas del mes"
          value={formatCurrency(stats?.ventas_mes ?? 0)}
          iconColor="text-brand-600"
          iconBg="bg-brand-50 dark:bg-brand-900/20"
        />
        <StatCard
          icon={Clock}
          label="Pedidos pendientes"
          value={String(stats?.pedidos_pendientes ?? 0)}
          iconColor="text-amber-600"
          iconBg="bg-amber-50 dark:bg-amber-900/20"
          alert={stats?.pedidos_pendientes && stats.pedidos_pendientes > 5}
        />
        <StatCard
          icon={Users}
          label="Clientes nuevos"
          value={String(stats?.clientes_nuevos_mes ?? 0)}
          iconColor="text-purple-600"
          iconBg="bg-purple-50 dark:bg-purple-900/20"
          sublabel="este mes"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Recent Orders */}
        <div className="lg:col-span-3 card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 dark:border-surface-800">
            <h2 className="text-sm font-semibold text-surface-900 dark:text-surface-50">Pedidos recientes</h2>
            <a href="/pedidos" className="text-xs text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-0.5">
              Ver todos <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {pedidosRecientes.length === 0 ? (
              <p className="text-center text-surface-400 text-sm py-8">No hay pedidos recientes</p>
            ) : pedidosRecientes.map(p => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-surface-400">#{p.numero}</span>
                    <span className="text-sm font-medium text-surface-800 dark:text-surface-200">{p.cliente_nombre}</span>
                  </div>
                  <span className={`text-xs capitalize ${ESTADO_COLORS[p.estado] ?? ''}`}>{p.estado}</span>
                </div>
                <span className="text-sm font-semibold text-surface-900 dark:text-surface-100">{formatCurrency(p.total)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="lg:col-span-2 card overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-surface-100 dark:border-surface-800">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-surface-900 dark:text-surface-50">Stock bajo</h2>
            {stats?.productos_bajo_stock ? (
              <span className="ml-auto badge bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                {stats.productos_bajo_stock}
              </span>
            ) : null}
          </div>
          <div className="divide-y divide-surface-100 dark:divide-surface-800">
            {productosBajoStock.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Package className="w-8 h-8 text-green-400 mb-2" />
                <p className="text-sm text-surface-400">Inventario en orden</p>
              </div>
            ) : productosBajoStock.map(p => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-surface-800 dark:text-surface-200 truncate max-w-[140px]">{p.nombre}</p>
                  <p className="text-xs text-surface-400 font-mono">{p.sku}</p>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-red-500">{p.stock}</span>
                  <span className="text-xs text-surface-400"> / {p.stock_minimo}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon: Icon, label, value, iconColor, iconBg, sublabel, alert
}: {
  icon: typeof DollarSign
  label: string
  value: string
  iconColor: string
  iconBg: string
  sublabel?: string
  alert?: boolean | null
}) {
  return (
    <div className={`stat-card ${alert ? 'ring-1 ring-amber-300 dark:ring-amber-700' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
      </div>
      <p className="text-xl sm:text-2xl font-bold text-surface-900 dark:text-surface-50 tabular-nums">{value}</p>
      <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">{label}{sublabel ? ` ${sublabel}` : ''}</p>
    </div>
  )
}
