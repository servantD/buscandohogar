-- ============================================================================
-- BuscandoHogar / UniHabitat — Datos iniciales (Seed PostgreSQL / Supabase)
-- ============================================================================

INSERT INTO campuses (code, name, city, state, is_featured) VALUES
  ('UNAM CU', 'UNAM - Ciudad Universitaria (CU)', 'Ciudad de México', 'CDMX', TRUE),
  ('Tec Santa Fe', 'Tec de Monterrey - Santa Fe', 'Ciudad de México', 'CDMX', TRUE),
  ('Tec MTY', 'Tec de Monterrey - Campus MTY', 'Monterrey', 'Nuevo León', TRUE),
  ('IPN Zacatenco', 'IPN - Zacatenco', 'Ciudad de México', 'CDMX', TRUE),
  ('UAM Xochimilco', 'UAM - Xochimilco', 'Ciudad de México', 'CDMX', TRUE),
  ('Anahuac Norte', 'Anáhuac - Campus Norte', 'Huixquilucan', 'Estado de México', TRUE),
  ('UdeG Guadalajara', 'UdeG - Guadalajara', 'Guadalajara', 'Jalisco', TRUE),
  ('FIC', 'FIC - Ciudad Universitaria', 'Culiacán', 'Sinaloa', FALSE),
  ('CU UAS', 'UAS - Ciudad Universitaria', 'Culiacán', 'Sinaloa', FALSE),
  ('BUAP Puebla', 'BUAP - Ciudad Universitaria Puebla', 'Puebla', 'Puebla', FALSE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO property_categories (slug, title, label, description, tone, sort_order) VALUES
  ('departamento', 'Casas Completas', 'Departamento Completo', 'Privacidad total para ti o con tus amigos organizados.', 'brand', 1),
  ('habitacion', 'Habitaciones Privadas', 'Habitación Privada', 'Cuartos amueblados con servicios e internet incluidos.', 'amber', 2),
  ('roomie', 'Busco Roomie', 'Busco Roomie', 'Conecta con estudiantes compatibles para compartir depa.', 'indigo', 3),
  ('cerca', 'A 10 mins de tu destino', 'Cerca de Campus', 'Camina a tus clases sin preocuparte por el tráfico.', 'emerald', 4)
ON CONFLICT (slug) DO NOTHING;

-- Usuarios demo (estudiante activo y arrendadores verificados)
INSERT INTO users (full_name, initials, email, role, faculty, campus_id, phone, is_verified_student, is_verified_landlord, deposit_protection_active)
SELECT
  'Usuario prueba', 'GO', 'ga.ortizt233@prueba.com', 'student',
  'Facultad de informática', c.id, '+52 55 1000 0001', TRUE, FALSE, TRUE
FROM campuses c WHERE c.code = 'UNAM CU'
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (full_name, initials, email, role, faculty, campus_id, phone, is_verified_student, is_verified_landlord, deposit_protection_active)
SELECT
  'Mariana Vega (Anfitrión)', 'MV', 'mariana.vega@unihabitat.mx', 'landlord',
  NULL, c.id, '+52 55 2000 0101', FALSE, TRUE, TRUE
FROM campuses c WHERE c.code = 'UNAM CU'
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (full_name, initials, email, role, faculty, campus_id, phone, is_verified_student, is_verified_landlord, deposit_protection_active)
SELECT
  'Ricardo Salinas (Anfitrión)', 'RS', 'ricardo.salinas@unihabitat.mx', 'landlord',
  NULL, c.id, '+52 33 3000 0202', FALSE, TRUE, TRUE
FROM campuses c WHERE c.code = 'UdeG Guadalajara'
ON CONFLICT (email) DO NOTHING;

-- Amenidades
INSERT INTO amenities (name, slug, is_filterable) VALUES
  ('WiFi Alta Velocidad', 'wifi-alta-velocidad', FALSE),
  ('Amueblado', 'amueblado', FALSE),
  ('Seguridad 24/7', 'seguridad-24-7', FALSE),
  ('Servicios Incluidos', 'servicios-incluidos', TRUE),
  ('Baño Privado', 'bano-privado', FALSE),
  ('WiFi 500MB', 'wifi-500mb', FALSE),
  ('Limpieza Semanal', 'limpieza-semanal', FALSE),
  ('Solo Chicas', 'solo-chicas', TRUE),
  ('WiFi Incluido', 'wifi-incluido', FALSE),
  ('Cocina Equipada', 'cocina-equipada', FALSE),
  ('Lavadora', 'lavadora', FALSE),
  ('Pet Friendly', 'pet-friendly', FALSE),
  ('Roof Garden', 'roof-garden', FALSE),
  ('Seguridad', 'seguridad', FALSE),
  ('2 Recámaras', '2-recamaras', FALSE),
  ('Gimnasio', 'gimnasio', FALSE),
  ('Alberca', 'alberca', FALSE),
  ('Balcón', 'balcon', FALSE),
  ('Aire Acondicionado', 'aire-acondicionado', FALSE),
  ('WiFi High-Speed', 'wifi-high-speed', FALSE),
  ('Terraza', 'terraza', FALSE),
  ('Estudio', 'estudio', FALSE)
ON CONFLICT (slug) DO NOTHING;

-- Propiedades iniciales (8 propiedades originales)
INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'mariana.vega@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'UNAM CU'),
  (SELECT id FROM property_categories WHERE slug = 'departamento'),
  'Loft Moderno CU UNAM con Balcón', 'departamento', 'Departamentos Completos',
  8500, 1200, '5 mins a UNAM CU (Coyoacán)', 5, 'Mixto', 'Verificado', 'published',
  '/images/properties/prop-01.jpg',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
  'Hermoso loft totalmente amueblado cerca de Metro Universidad. Incluye luz, agua, gas e internet. Ideal para estudiantes de licenciatura o posgrado que buscan privacidad y silencio.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Loft Moderno CU UNAM con Balcón');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'mariana.vega@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'Tec Santa Fe'),
  (SELECT id FROM property_categories WHERE slug = 'habitacion'),
  'Habitación Privada Tec Santa Fe', 'habitacion', 'Habitación Privada',
  6200, 900, '8 mins caminando a Tec Santa Fe', 8, 'Solo Chicas', 'Destacado', 'published',
  '/images/properties/prop-02.jpg',
  'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
  'Habitación amplia con cama matrimonial, closet espacioso y escritorio ergonómico de estudio. Ambiente tranquilo, limpio y muy seguro.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Habitación Privada Tec Santa Fe');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'mariana.vega@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'IPN Zacatenco'),
  (SELECT id FROM property_categories WHERE slug = 'roomie'),
  'Roomie Compartido IPN Zacatenco', 'roomie', 'Busco Roomie',
  4500, 600, '10 mins IPN Zacatenco / Lindavista', 10, 'Mixto', 'Nuevo', 'published',
  '/images/properties/prop-03.jpg',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'Buscamos roomie para departamento de 3 recámaras. Ambiente estudioso, respetuoso y organizado cerca de la plaza Lindavista.',
  FALSE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Roomie Compartido IPN Zacatenco');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'mariana.vega@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'UAM Xochimilco'),
  (SELECT id FROM property_categories WHERE slug = 'habitacion'),
  'Suite Individual UAM Xochimilco', 'habitacion', 'Habitación Privada',
  5800, 850, '12 mins UAM Xochimilco', 12, 'Mixto', 'Verificado', 'published',
  '/images/properties/prop-04.jpg',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
  'Suite independiente con cocineta propia y escritorio para proyectos. Zona muy tranquila en Calzada del Hueso.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Suite Individual UAM Xochimilco');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'mariana.vega@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'Anahuac Norte'),
  (SELECT id FROM property_categories WHERE slug = 'departamento'),
  'Depa Exclusivo Anáhuac Norte Interlomas', 'departamento', 'Departamentos Completos',
  12000, 1800, '5 mins Anáhuac Norte', 5, 'Solo Chicas', 'Destacado', 'published',
  '/images/properties/prop-05.jpg',
  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
  'Departamento de lujo compartido entre 2 estudiantes. Acabados de primera, estacionamiento subterráneo e increíble vista.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Depa Exclusivo Anáhuac Norte Interlomas');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'ricardo.salinas@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'UdeG Guadalajara'),
  (SELECT id FROM property_categories WHERE slug = 'departamento'),
  'Depa Amplio Zona UdeG Guadalajara', 'departamento', 'Departamentos Completos',
  7200, 1000, '7 mins UdeG CUCEI / Centro', 7, 'Mixto', 'Verificado', 'published',
  '/images/properties/prop-06.jpg',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
  'Espacioso departamento con iluminación natural, excelente ventilación y transporte público directo a campus universitario.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Depa Amplio Zona UdeG Guadalajara');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'ricardo.salinas@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'FIC'),
  (SELECT id FROM property_categories WHERE slug = 'habitacion'),
  'Habitación Económica Ubicada en CU', 'habitacion', 'Habitación Privada',
  5100, 750, '10 mins', 10, 'Solo Chicas', 'Nuevo', 'published',
  '/images/properties/prop-07.jpg',
  'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
  'Habitación climatizada a solo 2 calles de CU. Incluye todos los servicios básicos y mantenimiento.',
  FALSE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Habitación Económica Ubicada en CU');

INSERT INTO properties (
  landlord_id, campus_id, category_id, title, type, category,
  price, deposit, distance, walking_minutes, gender, tag, status,
  image, image_remote, description, is_verified
)
SELECT
  (SELECT id FROM users WHERE email = 'ricardo.salinas@unihabitat.mx'),
  (SELECT id FROM campuses WHERE code = 'CU UAS'),
  (SELECT id FROM property_categories WHERE slug = 'roomie'),
  'Roomie en 6 de enero', 'roomie', 'Busco Roomie',
  5500, 800, '20 min', 20, 'Mixto', 'Verificado', 'published',
  '/images/properties/prop-08.jpg',
  'https://images.unsplash.com/photo-1502005229762-cf1b2da7c5d6?auto=format&fit=crop&w=800&q=80',
  'Cuarto disponible en hermoso penthouse con terraza panorámica. Buscamos estudiante o profesionista joven responsable.',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title = 'Roomie en 6 de enero');

-- Enlazar amenidades a propiedades (N:M)
INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Loft Moderno CU UNAM con Balcón'
  AND a.name IN ('WiFi Alta Velocidad', 'Amueblado', 'Seguridad 24/7', 'Servicios Incluidos')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Habitación Privada Tec Santa Fe'
  AND a.name IN ('Baño Privado', 'WiFi 500MB', 'Limpieza Semanal', 'Servicios Incluidos', 'Solo Chicas')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Roomie Compartido IPN Zacatenco'
  AND a.name IN ('WiFi Incluido', 'Cocina Equipada', 'Lavadora', 'Pet Friendly')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Suite Individual UAM Xochimilco'
  AND a.name IN ('Servicios Incluidos', 'Amueblado', 'Roof Garden', 'Seguridad')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Depa Exclusivo Anáhuac Norte Interlomas'
  AND a.name IN ('2 Recámaras', 'Gimnasio', 'Alberca', 'Seguridad 24/7', 'Solo Chicas')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Depa Amplio Zona UdeG Guadalajara'
  AND a.name IN ('Amueblado', 'WiFi Incluido', 'Balcón', 'Servicios Incluidos')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Habitación Económica Ubicada en CU'
  AND a.name IN ('Aire Acondicionado', 'Servicios Incluidos', 'WiFi High-Speed', 'Solo Chicas')
ON CONFLICT DO NOTHING;

INSERT INTO property_amenities (property_id, amenity_id)
SELECT p.id, a.id FROM properties p, amenities a
WHERE p.title = 'Roomie en 6 de enero'
  AND a.name IN ('Terraza', 'WiFi 500MB', 'Servicios Incluidos', 'Estudio')
ON CONFLICT DO NOTHING;

-- UniTips
INSERT INTO tips (slug, title, teaser, body, sort_order) VALUES
  (
    'contrato',
    '5 Puntos clave para tu contrato estudiantil',
    '5 Puntos clave para revisar en tu primer contrato de renta',
    '1. Revisa que el contrato especifique claramente el costo de renta y la fecha exacta de pago. 2. Verifica si los servicios (luz, agua, internet) están incluidos o se dividen. 3. Revisa la cláusula de rescisión por término de semestre. 4. Exige un inventario con fotos antes de firmar. 5. Valida la identidad del arrendador con su INE.',
    1
  ),
  (
    'roomie',
    'Cómo organizar los gastos entre roomies',
    'Cómo organizar los gastos de luz e internet entre roomies',
    'Utiliza aplicaciones de división de gastos para registrar recibos de luz, agua y despensa común. Establezcan un día fijo al mes para las cuentas y definan reglas claras sobre compras compartidas (artículos de limpieza, papel higiénico).',
    2
  ),
  (
    'seguridad',
    'Checklist para tu primer día',
    'Checklist para tu primer día en un departamento universitario',
    'Toma fotografías con fecha de las condiciones iniciales del cuarto, prueba todos los contactos de luz y llaves de agua, solicita la contraseña del WiFi y confirma los teléfonos de emergencia de la zona.',
    3
  )
ON CONFLICT (slug) DO NOTHING;

-- Testimonios
INSERT INTO testimonials (user_id, property_id, campus_id, author_name, initials, role_label, avatar_class, quote, rating, is_featured)
SELECT
  NULL,
  (SELECT id FROM properties WHERE title = 'Loft Moderno CU UNAM con Balcón' LIMIT 1),
  (SELECT id FROM campuses WHERE code = 'UNAM CU'),
  'Sofia Ramírez', 'SR', 'Estudiante de Medicina, UNAM', 'bg-slate-300 text-slate-700',
  'Venir de Oaxaca a estudiar a UNAM CU me daba mucho miedo por las estafas. Con UniHabitat aparté mi habitación con total tranquilidad y todo estaba exactamente como en las fotos.',
  5, TRUE
WHERE NOT EXISTS (SELECT 1 FROM testimonials WHERE author_name = 'Sofia Ramírez');

INSERT INTO testimonials (user_id, property_id, campus_id, author_name, initials, role_label, avatar_class, quote, rating, is_featured)
SELECT
  NULL,
  (SELECT id FROM properties WHERE title = 'Habitación Privada Tec Santa Fe' LIMIT 1),
  (SELECT id FROM campuses WHERE code = 'Tec Santa Fe'),
  'Carlos Mendoza', 'CM', 'Ingeniería, Tec Santa Fe', 'bg-teal-200 text-teal-800',
  'Encontré a mi roomie actual en menos de 3 días. La plataforma nos ayudó a dividir los gastos de internet y luz con contratos super claros. ¡10/10!',
  5, TRUE
WHERE NOT EXISTS (SELECT 1 FROM testimonials WHERE author_name = 'Carlos Mendoza');

-- Métodos de pago iniciales del usuario demo
INSERT INTO payment_methods (user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, bank_name, is_default)
SELECT
  u.id, 'card', 'Visa Estudiante', 'Visa', '4242', 'Usuario prueba', 11, 2028, 'BBVA', TRUE
FROM users u
WHERE u.email = 'ga.ortizt233@prueba.com'
  AND NOT EXISTS (SELECT 1 FROM payment_methods pm WHERE pm.user_id = u.id AND pm.last4 = '4242');

INSERT INTO payment_methods (user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, bank_name, is_default)
SELECT
  u.id, 'SPEI', 'Cuenta BBVA Débito', 'BBVA', '8910', 'Usuario prueba', NULL, NULL, 'BBVA', FALSE
FROM users u
WHERE u.email = 'ga.ortizt233@prueba.com'
  AND NOT EXISTS (SELECT 1 FROM payment_methods pm WHERE pm.user_id = u.id AND pm.last4 = '8910');
