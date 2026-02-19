-- ============================================================
-- MOTOCRM - Esquema SQL Completo para Supabase
-- Versión 1.0
-- ============================================================

-- ============================================================
-- EXTENSIONES
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLA: profiles (extiende auth.users de Supabase)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL UNIQUE,
  full_name   TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'vendedor' CHECK (role IN ('admin', 'vendedor')),
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: categorias
-- ============================================================
CREATE TABLE IF NOT EXISTS public.categorias (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre      TEXT NOT NULL UNIQUE,
  descripcion TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: productos
-- ============================================================
CREATE TABLE IF NOT EXISTS public.productos (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre        TEXT NOT NULL,
  categoria_id  UUID REFERENCES public.categorias(id) ON DELETE SET NULL,
  precio        NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio >= 0),
  costo         NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (costo >= 0),
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo  INTEGER NOT NULL DEFAULT 5 CHECK (stock_minimo >= 0),
  sku           TEXT NOT NULL UNIQUE,
  activo        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: clientes
-- ============================================================
CREATE TABLE IF NOT EXISTS public.clientes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre      TEXT NOT NULL,
  telefono    TEXT NOT NULL,
  ciudad      TEXT NOT NULL,
  tipo_moto   TEXT,
  etiquetas   TEXT[] NOT NULL DEFAULT '{}',
  notas       TEXT,
  creado_por  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: pedidos
-- Secuencia auto-incremental para número legible de pedido
-- ============================================================
CREATE SEQUENCE IF NOT EXISTS pedido_numero_seq START 1001 INCREMENT 1;

CREATE TABLE IF NOT EXISTS public.pedidos (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  numero        INTEGER NOT NULL DEFAULT nextval('pedido_numero_seq') UNIQUE,
  cliente_id    UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  vendedor_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  estado        TEXT NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'pagado', 'enviado', 'entregado', 'cancelado')),
  metodo_pago   TEXT NOT NULL DEFAULT 'efectivo',
  subtotal      NUMERIC(12, 2) NOT NULL DEFAULT 0,
  descuento     NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total         NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notas         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: items_pedido
-- ============================================================
CREATE TABLE IF NOT EXISTS public.items_pedido (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pedido_id        UUID NOT NULL REFERENCES public.pedidos(id) ON DELETE CASCADE,
  producto_id      UUID NOT NULL REFERENCES public.productos(id) ON DELETE RESTRICT,
  cantidad         INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario  NUMERIC(12, 2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal         NUMERIC(12, 2) NOT NULL GENERATED ALWAYS AS (cantidad * precio_unitario) STORED,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLA: movimientos_inventario
-- Auditoría completa de movimientos de stock
-- ============================================================
CREATE TABLE IF NOT EXISTS public.movimientos_inventario (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  producto_id  UUID NOT NULL REFERENCES public.productos(id) ON DELETE RESTRICT,
  tipo         TEXT NOT NULL CHECK (tipo IN ('entrada', 'salida', 'ajuste')),
  cantidad     INTEGER NOT NULL,
  motivo       TEXT,
  pedido_id    UUID REFERENCES public.pedidos(id) ON DELETE SET NULL,
  usuario_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- ÍNDICES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_clientes_nombre ON public.clientes USING gin(to_tsvector('spanish', nombre));
CREATE INDEX IF NOT EXISTS idx_clientes_telefono ON public.clientes(telefono);
CREATE INDEX IF NOT EXISTS idx_clientes_creado_por ON public.clientes(creado_por);
CREATE INDEX IF NOT EXISTS idx_clientes_etiquetas ON public.clientes USING gin(etiquetas);

CREATE INDEX IF NOT EXISTS idx_productos_nombre ON public.productos USING gin(to_tsvector('spanish', nombre));
CREATE INDEX IF NOT EXISTS idx_productos_sku ON public.productos(sku);
CREATE INDEX IF NOT EXISTS idx_productos_categoria ON public.productos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_productos_activo ON public.productos(activo);
CREATE INDEX IF NOT EXISTS idx_productos_stock ON public.productos(stock);

CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON public.pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_vendedor ON public.pedidos(vendedor_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON public.pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_created_at ON public.pedidos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pedidos_numero ON public.pedidos(numero DESC);

CREATE INDEX IF NOT EXISTS idx_items_pedido ON public.items_pedido(pedido_id);
CREATE INDEX IF NOT EXISTS idx_items_producto ON public.items_pedido(producto_id);

CREATE INDEX IF NOT EXISTS idx_mov_producto ON public.movimientos_inventario(producto_id);
CREATE INDEX IF NOT EXISTS idx_mov_pedido ON public.movimientos_inventario(pedido_id);

-- ============================================================
-- TRIGGERS: updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_productos_updated_at BEFORE UPDATE ON public.productos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_clientes_updated_at BEFORE UPDATE ON public.clientes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_pedidos_updated_at BEFORE UPDATE ON public.pedidos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- TRIGGER: Crear profile automáticamente al registrar usuario
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'vendedor')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE public.profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items_pedido          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimientos_inventario ENABLE ROW LEVEL SECURITY;

-- Helper function: check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- ---- PROFILES ----
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_admin_all"
  ON public.profiles FOR ALL
  USING (public.is_admin());

-- ---- CATEGORIAS (todos pueden ver, solo admin modifica) ----
CREATE POLICY "categorias_select_all"
  ON public.categorias FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "categorias_admin_write"
  ON public.categorias FOR ALL
  USING (public.is_admin());

-- ---- PRODUCTOS (todos pueden ver, solo admin modifica) ----
CREATE POLICY "productos_select_all"
  ON public.productos FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "productos_admin_write"
  ON public.productos FOR ALL
  USING (public.is_admin());

-- Vendedores pueden actualizar stock al crear pedidos
CREATE POLICY "productos_vendedor_stock_update"
  ON public.productos FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- ---- CLIENTES ----
-- Admin ve todos; vendedor ve solo los suyos
CREATE POLICY "clientes_select"
  ON public.clientes FOR SELECT
  USING (public.is_admin() OR creado_por = auth.uid());

CREATE POLICY "clientes_insert"
  ON public.clientes FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' AND creado_por = auth.uid());

CREATE POLICY "clientes_update"
  ON public.clientes FOR UPDATE
  USING (public.is_admin() OR creado_por = auth.uid())
  WITH CHECK (public.is_admin() OR creado_por = auth.uid());

CREATE POLICY "clientes_delete"
  ON public.clientes FOR DELETE
  USING (public.is_admin());

-- ---- PEDIDOS ----
CREATE POLICY "pedidos_select"
  ON public.pedidos FOR SELECT
  USING (public.is_admin() OR vendedor_id = auth.uid());

CREATE POLICY "pedidos_insert"
  ON public.pedidos FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' AND vendedor_id = auth.uid());

CREATE POLICY "pedidos_update"
  ON public.pedidos FOR UPDATE
  USING (public.is_admin() OR vendedor_id = auth.uid());

CREATE POLICY "pedidos_delete"
  ON public.pedidos FOR DELETE
  USING (public.is_admin());

-- ---- ITEMS_PEDIDO ----
CREATE POLICY "items_select"
  ON public.items_pedido FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = items_pedido.pedido_id
      AND (public.is_admin() OR p.vendedor_id = auth.uid())
    )
  );

CREATE POLICY "items_insert"
  ON public.items_pedido FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pedidos p
      WHERE p.id = items_pedido.pedido_id
      AND p.vendedor_id = auth.uid()
    )
  );

CREATE POLICY "items_admin"
  ON public.items_pedido FOR ALL
  USING (public.is_admin());

-- ---- MOVIMIENTOS INVENTARIO ----
CREATE POLICY "movimientos_select"
  ON public.movimientos_inventario FOR SELECT
  USING (public.is_admin() OR usuario_id = auth.uid());

CREATE POLICY "movimientos_insert"
  ON public.movimientos_inventario FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' AND usuario_id = auth.uid());

-- ============================================================
-- DATOS DE EJEMPLO (categorías base)
-- ============================================================
INSERT INTO public.categorias (nombre, descripcion) VALUES
  ('Filtros', 'Filtros de aire, aceite y combustible'),
  ('Frenos', 'Pastillas, discos y cables de freno'),
  ('Motor', 'Pistones, anillos, válvulas y accesorios de motor'),
  ('Transmisión', 'Cadenas, piñones y coronas'),
  ('Eléctrico', 'Luces, baterías, fusibles y cables'),
  ('Suspensión', 'Amortiguadores, horquillas y resortes'),
  ('Carrocería', 'Guardabarros, tapas y plásticos'),
  ('Lubricantes', 'Aceites y grasas especializadas'),
  ('Herramientas', 'Herramientas especiales para moto')
ON CONFLICT (nombre) DO NOTHING;

-- ============================================================
-- FIN DEL ESQUEMA
-- ============================================================
