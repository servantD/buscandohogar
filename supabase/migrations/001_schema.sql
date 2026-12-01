-- ============================================================================
-- BuscandoHogar / UniHabitat — Esquema PostgreSQL / Supabase
-- Tablas relacionales completas con llaves foráneas, restricciones e índices.
-- Compatible con Supabase (PostgreSQL 15+) y PostgreSQL local / PGlite.
-- ============================================================================

-- 1. Universidades / Campus
CREATE TABLE IF NOT EXISTS campuses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categorías de alojamiento
CREATE TABLE IF NOT EXISTS property_categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'brand',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 3. Usuarios (estudiantes, arrendadores y administradores)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  auth_user_id UUID UNIQUE,
  full_name TEXT NOT NULL,
  initials TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'landlord', 'admin')),
  faculty TEXT,
  campus_id BIGINT REFERENCES campuses(id) ON DELETE SET NULL,
  phone TEXT,
  is_verified_student BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified_landlord BOOLEAN NOT NULL DEFAULT FALSE,
  deposit_protection_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Propiedades / Alojamientos
CREATE TABLE IF NOT EXISTS properties (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  landlord_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campus_id BIGINT NOT NULL REFERENCES campuses(id) ON DELETE RESTRICT,
  category_id BIGINT REFERENCES property_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('departamento', 'habitacion', 'roomie')),
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  deposit INTEGER NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  distance TEXT NOT NULL,
  walking_minutes INTEGER CHECK (walking_minutes >= 0),
  gender TEXT NOT NULL DEFAULT 'Mixto' CHECK (gender IN ('Mixto', 'Solo Chicas', 'Solo Chicos')),
  tag TEXT NOT NULL DEFAULT 'Nuevo' CHECK (tag IN ('Verificado', 'Destacado', 'Nuevo')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('pending_verification', 'published', 'rented', 'paused')),
  image TEXT,
  image_remote TEXT,
  description TEXT NOT NULL,
  house_rules TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Catálogo de amenidades y relación N:M con propiedades
CREATE TABLE IF NOT EXISTS amenities (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  is_filterable BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS property_amenities (
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  amenity_id BIGINT NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (property_id, amenity_id)
);

-- 6. Favoritos guardados por usuario
CREATE TABLE IF NOT EXISTS favorites (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, property_id)
);

-- 7. Solicitudes de apartado (carrito draft + historial pagado en custodia SPEI)
CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'pending_payment', 'paid_escrow', 'confirmed', 'cancelled', 'completed')
  ),
  payment_method TEXT NOT NULL DEFAULT 'SPEI' CHECK (payment_method IN ('SPEI', 'card')),
  spei_reference TEXT UNIQUE,
  subtotal_deposit INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_deposit >= 0),
  escrow_release_hours INTEGER NOT NULL DEFAULT 24,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS booking_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  deposit_amount INTEGER NOT NULL CHECK (deposit_amount >= 0),
  monthly_rent INTEGER NOT NULL CHECK (monthly_rent > 0),
  move_in_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, property_id)
);

-- 8. Cola de verificación de propiedades publicadas
CREATE TABLE IF NOT EXISTS verification_requests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  submitted_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'approved', 'rejected')),
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 9. Guías UniTips
CREATE TABLE IF NOT EXISTS tips (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  teaser TEXT NOT NULL,
  body TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Testimonios de estudiantes (enlazados a usuario, propiedad y campus)
CREATE TABLE IF NOT EXISTS testimonials (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  property_id BIGINT REFERENCES properties(id) ON DELETE SET NULL,
  campus_id BIGINT REFERENCES campuses(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  initials TEXT NOT NULL,
  role_label TEXT NOT NULL,
  avatar_class TEXT NOT NULL DEFAULT 'bg-slate-300 text-slate-700',
  quote TEXT NOT NULL,
  rating SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Suscriptores de alertas / newsletter por campus
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  campus_id BIGINT REFERENCES campuses(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Consultas / contacto directo con arrendadores
CREATE TABLE IF NOT EXISTS property_inquiries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Métodos de pago guardados por usuario (tarjeta tokenizada/enmascarada o cuenta SPEI)
CREATE TABLE IF NOT EXISTS payment_methods (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method_type TEXT NOT NULL CHECK (method_type IN ('card', 'SPEI')),
  label TEXT NOT NULL,
  brand TEXT NOT NULL,
  last4 TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  exp_month SMALLINT CHECK (exp_month BETWEEN 1 AND 12),
  exp_year SMALLINT CHECK (exp_year >= 2024),
  bank_name TEXT,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Transacciones y comprobantes de pago (SPEI o Tarjeta) enlazados a bookings y users
CREATE TABLE IF NOT EXISTS payments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_method_id BIGINT REFERENCES payment_methods(id) ON DELETE SET NULL,
  method_type TEXT NOT NULL CHECK (method_type IN ('SPEI', 'card')),
  provider_brand TEXT NOT NULL,
  last4 TEXT,
  bank_name TEXT,
  clabe_destination TEXT,
  tracking_key TEXT,
  reference_code TEXT NOT NULL UNIQUE,
  installments SMALLINT NOT NULL DEFAULT 1 CHECK (installments IN (1, 3, 6)),
  amount INTEGER NOT NULL CHECK (amount > 0),
  commission_amount INTEGER NOT NULL DEFAULT 0 CHECK (commission_amount >= 0),
  status TEXT NOT NULL DEFAULT 'authorized_escrow' CHECK (
    status IN ('pending_transfer', 'authorized_escrow', 'released', 'refunded', 'failed')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

-- Índices para búsquedas y joins frecuentes
CREATE INDEX IF NOT EXISTS idx_properties_campus_id ON properties(campus_id);
CREATE INDEX IF NOT EXISTS idx_properties_type_status ON properties(type, status);
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(price);
CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_status ON bookings(user_id, status);
CREATE INDEX IF NOT EXISTS idx_booking_items_booking_id ON booking_items(booking_id);
CREATE INDEX IF NOT EXISTS idx_verification_status ON verification_requests(status);
CREATE INDEX IF NOT EXISTS idx_payment_methods_user_id ON payment_methods(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking_id ON payments(booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);

-- Vista unificada del catálogo de propiedades con campus, arrendador y amenidades
CREATE OR REPLACE VIEW v_properties_catalog AS
SELECT
  p.id,
  p.title,
  p.type,
  p.category,
  p.price,
  p.deposit,
  c.code AS campus,
  c.name AS campus_name,
  c.city AS campus_city,
  p.distance,
  p.walking_minutes,
  p.gender,
  p.tag,
  p.status,
  p.image,
  p.image_remote,
  p.description,
  p.house_rules,
  p.is_verified,
  p.landlord_id,
  u.full_name AS landlord_name,
  u.is_verified_landlord AS landlord_verified,
  p.campus_id,
  p.created_at,
  COALESCE(
    ARRAY_AGG(a.name ORDER BY a.name) FILTER (WHERE a.id IS NOT NULL),
    ARRAY[]::TEXT[]
  ) AS amenities
FROM properties p
JOIN campuses c ON c.id = p.campus_id
JOIN users u ON u.id = p.landlord_id
LEFT JOIN property_amenities pa ON pa.property_id = p.id
LEFT JOIN amenities a ON a.id = pa.amenity_id
GROUP BY p.id, c.id, u.id;
