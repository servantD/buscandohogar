-- ============================================================================
-- BuscandoHogar / UniHabitat — Políticas RLS para Supabase Cloud
-- Ejecutar en Supabase SQL Editor / CLI después de 001_schema.sql.
-- ============================================================================

ALTER TABLE campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE property_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Lectura pública de catálogos y listados publicados
CREATE POLICY "Public read campuses" ON campuses FOR SELECT USING (true);
CREATE POLICY "Public read categories" ON property_categories FOR SELECT USING (true);
CREATE POLICY "Public read amenities" ON amenities FOR SELECT USING (true);
CREATE POLICY "Public read property_amenities" ON property_amenities FOR SELECT USING (true);
CREATE POLICY "Public read tips" ON tips FOR SELECT USING (true);
CREATE POLICY "Public read testimonials" ON testimonials FOR SELECT USING (is_featured = true);

CREATE POLICY "Public read published properties" ON properties
  FOR SELECT USING (status = 'published');

-- Políticas por usuario autenticado en Supabase Auth (auth.uid())
CREATE POLICY "Users read own profile" ON users
  FOR SELECT USING (auth.uid() = auth_user_id);

CREATE POLICY "Users update own profile" ON users
  FOR UPDATE USING (auth.uid() = auth_user_id);

CREATE POLICY "Landlords insert properties" ON properties
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM users u WHERE u.id = landlord_id AND u.auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own favorites" ON favorites
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = user_id AND u.auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own bookings" ON bookings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = user_id AND u.auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own booking items" ON booking_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM bookings b
      JOIN users u ON u.id = b.user_id
      WHERE b.id = booking_id AND u.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Anyone can subscribe newsletter" ON newsletter_subscribers
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users manage own inquiries" ON property_inquiries
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = student_id AND u.auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own payment methods" ON payment_methods
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = user_id AND u.auth_user_id = auth.uid())
  );

CREATE POLICY "Users manage own payments" ON payments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users u WHERE u.id = user_id AND u.auth_user_id = auth.uid())
  );
