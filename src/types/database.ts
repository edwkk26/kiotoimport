export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string
          role: 'admin' | 'vendedor'
          avatar_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name: string
          role?: 'admin' | 'vendedor'
          avatar_url?: string | null
        }
        Update: {
          full_name?: string
          role?: 'admin' | 'vendedor'
          avatar_url?: string | null
          updated_at?: string
        }
      }
      clientes: {
        Row: {
          id: string
          nombre: string
          telefono: string
          ciudad: string
          tipo_moto: string | null
          etiquetas: string[]
          notas: string | null
          creado_por: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nombre: string
          telefono: string
          ciudad: string
          tipo_moto?: string | null
          etiquetas?: string[]
          notas?: string | null
          creado_por: string
        }
        Update: {
          nombre?: string
          telefono?: string
          ciudad?: string
          tipo_moto?: string | null
          etiquetas?: string[]
          notas?: string | null
          updated_at?: string
        }
      }
      categorias: {
        Row: {
          id: string
          nombre: string
          descripcion: string | null
          created_at: string
        }
        Insert: {
          id?: string
          nombre: string
          descripcion?: string | null
        }
        Update: {
          nombre?: string
          descripcion?: string | null
        }
      }
      productos: {
        Row: {
          id: string
          nombre: string
          categoria_id: string | null
          precio: number
          costo: number
          stock: number
          stock_minimo: number
          sku: string
          activo: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nombre: string
          categoria_id?: string | null
          precio: number
          costo: number
          stock?: number
          stock_minimo?: number
          sku: string
          activo?: boolean
        }
        Update: {
          nombre?: string
          categoria_id?: string | null
          precio?: number
          costo?: number
          stock?: number
          stock_minimo?: number
          sku?: string
          activo?: boolean
          updated_at?: string
        }
      }
      pedidos: {
        Row: {
          id: string
          numero: number
          cliente_id: string
          vendedor_id: string
          estado: 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado'
          metodo_pago: string
          subtotal: number
          descuento: number
          total: number
          notas: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          cliente_id: string
          vendedor_id: string
          estado?: 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado'
          metodo_pago: string
          subtotal: number
          descuento?: number
          total: number
          notas?: string | null
        }
        Update: {
          estado?: 'pendiente' | 'pagado' | 'enviado' | 'entregado' | 'cancelado'
          metodo_pago?: string
          subtotal?: number
          descuento?: number
          total?: number
          notas?: string | null
          updated_at?: string
        }
      }
      items_pedido: {
        Row: {
          id: string
          pedido_id: string
          producto_id: string
          cantidad: number
          precio_unitario: number
          subtotal: number
          created_at: string
        }
        Insert: {
          id?: string
          pedido_id: string
          producto_id: string
          cantidad: number
          precio_unitario: number
          subtotal: number
        }
        Update: {
          cantidad?: number
          precio_unitario?: number
          subtotal?: number
        }
      }
      movimientos_inventario: {
        Row: {
          id: string
          producto_id: string
          tipo: 'entrada' | 'salida' | 'ajuste'
          cantidad: number
          motivo: string | null
          pedido_id: string | null
          usuario_id: string
          created_at: string
        }
        Insert: {
          id?: string
          producto_id: string
          tipo: 'entrada' | 'salida' | 'ajuste'
          cantidad: number
          motivo?: string | null
          pedido_id?: string | null
          usuario_id: string
        }
        Update: never
      }
    }
    Views: {
      pedidos_detalle: {
        Row: {
          id: string
          numero: number
          cliente_nombre: string
          cliente_telefono: string
          vendedor_nombre: string
          estado: string
          metodo_pago: string
          total: number
          created_at: string
        }
      }
    }
    Functions: {
      get_dashboard_stats: {
        Args: Record<string, never>
        Returns: {
          ventas_hoy: number
          ventas_mes: number
          pedidos_pendientes: number
          clientes_nuevos_mes: number
          productos_bajo_stock: number
        }[]
      }
    }
  }
}

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Cliente = Database['public']['Tables']['clientes']['Row']
export type Producto = Database['public']['Tables']['productos']['Row']
export type Pedido = Database['public']['Tables']['pedidos']['Row']
export type ItemPedido = Database['public']['Tables']['items_pedido']['Row']
export type Categoria = Database['public']['Tables']['categorias']['Row']
export type MovimientoInventario = Database['public']['Tables']['movimientos_inventario']['Row']

// Extended types with joins
export interface PedidoConDetalle extends Pedido {
  cliente: Pick<Cliente, 'id' | 'nombre' | 'telefono'>
  vendedor: Pick<Profile, 'id' | 'full_name'>
  items: (ItemPedido & { producto: Pick<Producto, 'id' | 'nombre' | 'sku'> })[]
}

export interface ProductoConCategoria extends Producto {
  categoria: Categoria | null
}

export interface ClienteConPedidos extends Cliente {
  pedidos_count?: number
  total_compras?: number
}
