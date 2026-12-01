import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDbInfo, initDatabase, query, withTransaction } from './db.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const DEFAULT_USER_EMAIL = 'ga.ortizt233@prueba.com';
const UNIHABITAT_CLABE = '646180110400000018';

app.use(cors());
app.use(express.json());

function detectCardBrand(digits) {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Tarjeta';
}

function mapPaymentMethod(row) {
  return {
    id: Number(row.id),
    methodType: row.method_type,
    label: row.label,
    brand: row.brand,
    last4: row.last4,
    holderName: row.holder_name,
    expMonth: row.exp_month ? Number(row.exp_month) : null,
    expYear: row.exp_year ? Number(row.exp_year) : null,
    bankName: row.bank_name,
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
  };
}

async function getPaymentMethodsForUser(userId) {
  const { rows } = await query(
    `SELECT * FROM payment_methods
     WHERE user_id = $1
     ORDER BY is_default DESC, created_at DESC`,
    [userId]
  );
  return rows.map(mapPaymentMethod);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function mapProperty(row) {
  return {
    id: Number(row.id),
    title: row.title,
    type: row.type,
    category: row.category,
    price: Number(row.price),
    deposit: Number(row.deposit),
    campus: row.campus,
    campusName: row.campus_name,
    campusCity: row.campus_city,
    campusId: Number(row.campus_id),
    distance: row.distance,
    walkingMinutes: row.walking_minutes !== null ? Number(row.walking_minutes) : null,
    gender: row.gender,
    tag: row.tag,
    status: row.status,
    image: row.image,
    imageRemote: row.image_remote,
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    description: row.description,
    houseRules: row.house_rules,
    isVerified: Boolean(row.is_verified),
    landlordId: Number(row.landlord_id),
    landlordName: row.landlord_name,
    landlordVerified: Boolean(row.landlord_verified),
    createdAt: row.created_at,
  };
}

async function resolveUserId(rawUserId) {
  if (rawUserId) {
    const id = Number(rawUserId);
    if (Number.isInteger(id) && id > 0) {
      const { rows } = await query('SELECT id FROM users WHERE id = $1', [id]);
      if (rows[0]) return Number(rows[0].id);
    }
  }
  const { rows } = await query('SELECT id FROM users WHERE email = $1', [DEFAULT_USER_EMAIL]);
  if (rows[0]) return Number(rows[0].id);

  const fallback = await query('SELECT id FROM users ORDER BY id ASC LIMIT 1');
  if (!fallback.rows[0]) throw new Error('No hay usuarios registrados en la base de datos');
  return Number(fallback.rows[0].id);
}

async function getFavoritesForUser(userId) {
  const { rows } = await query(
    `SELECT v.*
     FROM favorites f
     JOIN v_properties_catalog v ON v.id = f.property_id
     WHERE f.user_id = $1
     ORDER BY f.created_at DESC`,
    [userId]
  );
  return rows.map(mapProperty);
}

async function getDraftBookingState(userId) {
  const { rows: draftRows } = await query(
    `SELECT id, status, subtotal_deposit, payment_method, created_at
     FROM bookings
     WHERE user_id = $1 AND status = 'draft'
     ORDER BY id DESC
     LIMIT 1`,
    [userId]
  );

  const draft = draftRows[0] || null;
  let items = [];

  if (draft) {
    const { rows: itemRows } = await query(
      `SELECT bi.id AS booking_item_id, bi.deposit_amount, bi.monthly_rent, bi.move_in_date, bi.notes, v.*
       FROM booking_items bi
       JOIN v_properties_catalog v ON v.id = bi.property_id
       WHERE bi.booking_id = $1
       ORDER BY bi.created_at DESC`,
      [draft.id]
    );
    items = itemRows.map((row) => ({
      ...mapProperty(row),
      bookingItemId: Number(row.booking_item_id),
      moveInDate: row.move_in_date,
      notes: row.notes,
    }));
  }

  const { rows: historyRows } = await query(
    `SELECT b.id, b.status, b.payment_method, b.spei_reference, b.subtotal_deposit, b.created_at, b.paid_at,
            COUNT(bi.id)::int AS items_count,
            COALESCE(ARRAY_AGG(p.title ORDER BY bi.id) FILTER (WHERE p.id IS NOT NULL), ARRAY[]::TEXT[]) AS property_titles,
            pay.provider_brand, pay.last4, pay.bank_name, pay.clabe_destination,
            pay.tracking_key, pay.installments, pay.status AS payment_status
     FROM bookings b
     LEFT JOIN booking_items bi ON bi.booking_id = b.id
     LEFT JOIN properties p ON p.id = bi.property_id
     LEFT JOIN payments pay ON pay.booking_id = b.id
     WHERE b.user_id = $1 AND b.status <> 'draft'
     GROUP BY b.id, pay.id
     ORDER BY b.created_at DESC`,
    [userId]
  );

  return {
    bookingId: draft ? Number(draft.id) : null,
    items,
    subtotal: draft ? Number(draft.subtotal_deposit) : 0,
    history: historyRows.map((h) => ({
      id: Number(h.id),
      status: h.status,
      paymentMethod: h.payment_method,
      speiReference: h.spei_reference,
      subtotalDeposit: Number(h.subtotal_deposit),
      itemsCount: Number(h.items_count),
      propertyTitles: Array.isArray(h.property_titles) ? h.property_titles : [],
      providerBrand: h.provider_brand || null,
      last4: h.last4 || null,
      bankName: h.bank_name || null,
      clabeDestination: h.clabe_destination || null,
      trackingKey: h.tracking_key || null,
      installments: h.installments ? Number(h.installments) : 1,
      paymentStatus: h.payment_status || null,
      createdAt: h.created_at,
      paidAt: h.paid_at,
    })),
  };
}

async function syncBookingSubtotal(txQuery, bookingId) {
  const { rows } = await txQuery(
    `SELECT COALESCE(SUM(deposit_amount), 0)::int AS total
     FROM booking_items
     WHERE booking_id = $1`,
    [bookingId]
  );
  const total = Number(rows[0]?.total || 0);
  await txQuery('UPDATE bookings SET subtotal_deposit = $1 WHERE id = $2', [total, bookingId]);
  return total;
}

// Salud y métricas de la base de datos
app.get('/api/health', async (_req, res) => {
  try {
    const info = await getDbInfo();
    const { rows } = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM campuses) AS campuses,
        (SELECT COUNT(*)::int FROM users) AS users,
        (SELECT COUNT(*)::int FROM properties) AS properties,
        (SELECT COUNT(*)::int FROM favorites) AS favorites,
        (SELECT COUNT(*)::int FROM bookings) AS bookings,
        (SELECT COUNT(*)::int FROM newsletter_subscribers) AS newsletter_subscribers,
        (SELECT COUNT(*)::int FROM verification_requests) AS verification_requests,
        (SELECT COUNT(*)::int FROM property_inquiries) AS property_inquiries,
        (SELECT COUNT(*)::int FROM payment_methods) AS payment_methods,
        (SELECT COUNT(*)::int FROM payments) AS payments
    `);
    res.json({ ok: true, database: info, counts: rows[0] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Carga inicial unificada para el frontend
app.get('/api/bootstrap', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const [campusesRes, categoriesRes, propertiesRes, tipsRes, testimonialsRes, profileRes] =
      await Promise.all([
        query('SELECT id, code, name, city, state, is_featured FROM campuses ORDER BY is_featured DESC, name ASC'),
        query('SELECT id, slug, title, label, description, tone, sort_order FROM property_categories ORDER BY sort_order ASC'),
        query("SELECT * FROM v_properties_catalog WHERE status = 'published' ORDER BY created_at DESC, id ASC"),
        query('SELECT id, slug, title, teaser, body, sort_order FROM tips ORDER BY sort_order ASC'),
        query(
          `SELECT t.id, t.author_name, t.initials, t.role_label, t.avatar_class, t.quote, t.rating,
                  c.code AS campus_code, p.title AS property_title
           FROM testimonials t
           LEFT JOIN campuses c ON c.id = t.campus_id
           LEFT JOIN properties p ON p.id = t.property_id
           WHERE t.is_featured = TRUE
           ORDER BY t.id ASC`
        ),
        query(
          `SELECT u.id, u.full_name, u.initials, u.email, u.role, u.faculty, u.campus_id, u.phone,
                  u.is_verified_student, u.is_verified_landlord, u.deposit_protection_active,
                  c.code AS campus_code, c.name AS campus_name
           FROM users u
           LEFT JOIN campuses c ON c.id = u.campus_id
           WHERE u.id = $1`,
          [userId]
        ),
      ]);

    const [favorites, bookingState, paymentMethods] = await Promise.all([
      getFavoritesForUser(userId),
      getDraftBookingState(userId),
      getPaymentMethodsForUser(userId),
    ]);

    const u = profileRes.rows[0];
    res.json({
      campuses: campusesRes.rows.map((c) => ({
        id: Number(c.id),
        value: c.code,
        label: c.name,
        city: c.city,
        state: c.state,
        isFeatured: Boolean(c.is_featured),
      })),
      categories: categoriesRes.rows.map((cat) => ({
        id: cat.slug,
        title: cat.title,
        label: cat.label,
        description: cat.description,
        filter: cat.slug,
        tone: cat.tone,
      })),
      properties: propertiesRes.rows.map(mapProperty),
      tips: tipsRes.rows,
      testimonials: testimonialsRes.rows.map((t) => ({
        id: Number(t.id),
        initials: t.initials,
        name: t.author_name,
        role: t.role_label,
        quote: t.quote,
        avatar: t.avatar_class,
        rating: Number(t.rating),
        campusCode: t.campus_code,
        propertyTitle: t.property_title,
      })),
      user: u
        ? {
            id: Number(u.id),
            fullName: u.full_name,
            initials: u.initials,
            email: u.email,
            role: u.role,
            faculty: u.faculty,
            campusId: u.campus_id ? Number(u.campus_id) : null,
            campusCode: u.campus_code,
            campusName: u.campus_name,
            phone: u.phone,
            isVerifiedStudent: Boolean(u.is_verified_student),
            isVerifiedLandlord: Boolean(u.is_verified_landlord),
            depositProtectionActive: Boolean(u.deposit_protection_active),
          }
        : null,
      favorites,
      bookings: bookingState.items,
      bookingHistory: bookingState.history,
      paymentMethods,
      speiDestination: {
        bank: 'STP (Sistema de Transferencias y Pagos)',
        beneficiary: 'UniHabitat Custodia Estudiantil S.A. de C.V.',
        clabe: UNIHABITAT_CLABE,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Propiedades: listar y filtrar
app.get('/api/properties', async (req, res) => {
  try {
    const { category, q, maxBudget, preference } = req.query;
    const { rows } = await query(
      "SELECT * FROM v_properties_catalog WHERE status = 'published' ORDER BY created_at DESC, id ASC"
    );
    let list = rows.map(mapProperty);

    if (category && category !== 'all') {
      list = list.filter(
        (p) =>
          p.type === category ||
          (category === 'cerca' && p.distance.toLowerCase().includes('mins')) ||
          (category === 'verified' && p.tag === 'Verificado') ||
          p.amenities.includes(category)
      );
    }
    if (q) {
      const term = String(q).toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(term) ||
          p.campus.toLowerCase().includes(term) ||
          p.distance.toLowerCase().includes(term)
      );
    }
    if (maxBudget && maxBudget !== 'all') {
      const cap = Number(maxBudget);
      if (Number.isFinite(cap)) list = list.filter((p) => p.price <= cap);
    }
    if (preference && preference !== 'all') {
      list = list.filter((p) => p.amenities.includes(preference));
    }

    res.json({ properties: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Publicar nueva propiedad (enlazada a users, campuses, property_categories, amenities y verification_requests)
app.post('/api/properties', async (req, res) => {
  try {
    const {
      title,
      type = 'habitacion',
      price,
      deposit,
      campus,
      distance,
      walkingMinutes,
      gender = 'Mixto',
      description,
      houseRules,
      amenities = [],
      userId,
    } = req.body || {};

    if (!title?.trim() || !campus?.trim() || !description?.trim() || !Number(price)) {
      return res.status(400).json({
        error: 'Título, modalidad, renta mensual, campus y descripción son obligatorios.',
      });
    }

    const numericPrice = Math.round(Number(price));
    if (numericPrice <= 0) {
      return res.status(400).json({ error: 'La renta mensual debe ser mayor a 0.' });
    }

    const numericDeposit =
      deposit !== undefined && deposit !== ''
        ? Math.max(0, Math.round(Number(deposit)))
        : Math.round(numericPrice * 0.15);

    const ownerId = await resolveUserId(userId);
    const categoryLabelMap = {
      departamento: 'Departamentos Completos',
      habitacion: 'Habitación Privada',
      roomie: 'Busco Roomie',
    };
    const categoryLabel = categoryLabelMap[type] || 'Habitación Privada';

    const createdProperty = await withTransaction(async (tx) => {
      // Buscar campus por código o nombre aproximado; si no existe, crearlo
      let campusRow = (
        await tx(
          'SELECT id, code FROM campuses WHERE LOWER(code) = LOWER($1) OR LOWER(name) LIKE LOWER($2) LIMIT 1',
          [campus.trim(), `%${campus.trim()}%`]
        )
      ).rows[0];

      if (!campusRow) {
        const insertedCampus = await tx(
          `INSERT INTO campuses (code, name, city, state, is_featured)
           VALUES ($1, $2, 'México', 'Por definir', FALSE)
           RETURNING id, code`,
          [campus.trim().slice(0, 40), campus.trim()]
        );
        campusRow = insertedCampus.rows[0];
      }

      const catRow = (
        await tx('SELECT id FROM property_categories WHERE slug = $1 LIMIT 1', [type])
      ).rows[0];

      const walking =
        walkingMinutes !== undefined && walkingMinutes !== ''
          ? Math.max(0, Math.round(Number(walkingMinutes)))
          : 10;
      const distText = distance?.trim() || `${walking} mins a ${campusRow.code}`;

      const propRes = await tx(
        `INSERT INTO properties (
           landlord_id, campus_id, category_id, title, type, category,
           price, deposit, distance, walking_minutes, gender, tag, status,
           image, image_remote, description, house_rules, is_verified
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Nuevo', 'published',
                 '/images/placeholders/property.jpg',
                 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
                 $12, $13, FALSE)
         RETURNING id`,
        [
          ownerId,
          campusRow.id,
          catRow?.id || null,
          title.trim(),
          type,
          categoryLabel,
          numericPrice,
          numericDeposit,
          distText,
          walking,
          gender,
          description.trim(),
          houseRules?.trim() || null,
        ]
      );
      const propertyId = Number(propRes.rows[0].id);

      const cleanAmenities = Array.isArray(amenities)
        ? amenities.map((a) => String(a).trim()).filter(Boolean)
        : String(amenities || '')
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean);

      if (gender === 'Solo Chicas' && !cleanAmenities.includes('Solo Chicas')) {
        cleanAmenities.push('Solo Chicas');
      }
      if (cleanAmenities.length === 0) {
        cleanAmenities.push('Servicios Incluidos');
      }

      for (const name of cleanAmenities) {
        const slug = slugify(name);
        if (!slug) continue;
        await tx(
          `INSERT INTO amenities (name, slug, is_filterable)
           VALUES ($1, $2, $3)
           ON CONFLICT (slug) DO NOTHING`,
          [name, slug, name === 'Solo Chicas' || name === 'Servicios Incluidos']
        );
        const amenityRow = (
          await tx('SELECT id FROM amenities WHERE slug = $1 LIMIT 1', [slug])
        ).rows[0];
        if (amenityRow) {
          await tx(
            `INSERT INTO property_amenities (property_id, amenity_id)
             VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [propertyId, amenityRow.id]
          );
        }
      }

      // Crear ticket de verificación vinculado
      await tx(
        `INSERT INTO verification_requests (property_id, submitted_by, status)
         VALUES ($1, $2, 'pending')`,
        [propertyId, ownerId]
      );

      const fullRow = (
        await tx('SELECT * FROM v_properties_catalog WHERE id = $1', [propertyId])
      ).rows[0];
      return mapProperty(fullRow);
    });

    res.status(201).json({ property: createdProperty });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Favoritos enlazados al usuario
app.get('/api/favorites', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const favorites = await getFavoritesForUser(userId);
    res.json({ favorites });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/favorites/toggle', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const propertyId = Number(req.body?.propertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return res.status(400).json({ error: 'propertyId inválido' });
    }

    const existsRes = await query(
      'SELECT id FROM favorites WHERE user_id = $1 AND property_id = $2',
      [userId, propertyId]
    );

    let action = 'added';
    if (existsRes.rows[0]) {
      await query('DELETE FROM favorites WHERE id = $1', [existsRes.rows[0].id]);
      action = 'removed';
    } else {
      await query('INSERT INTO favorites (user_id, property_id) VALUES ($1, $2)', [
        userId,
        propertyId,
      ]);
    }

    const favorites = await getFavoritesForUser(userId);
    res.json({ action, favorites });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Apartados (carrito draft + checkout SPEI con historial)
app.get('/api/bookings', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const state = await getDraftBookingState(userId);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings/items', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const propertyId = Number(req.body?.propertyId);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return res.status(400).json({ error: 'propertyId inválido' });
    }

    await withTransaction(async (tx) => {
      const propRow = (
        await tx('SELECT id, price, deposit FROM properties WHERE id = $1', [propertyId])
      ).rows[0];
      if (!propRow) throw new Error('Propiedad no encontrada');

      let draftRow = (
        await tx(
          "SELECT id FROM bookings WHERE user_id = $1 AND status = 'draft' ORDER BY id DESC LIMIT 1",
          [userId]
        )
      ).rows[0];

      if (!draftRow) {
        draftRow = (
          await tx("INSERT INTO bookings (user_id, status) VALUES ($1, 'draft') RETURNING id", [
            userId,
          ])
        ).rows[0];
      }

      await tx(
        `INSERT INTO booking_items (booking_id, property_id, deposit_amount, monthly_rent)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (booking_id, property_id) DO NOTHING`,
        [draftRow.id, propertyId, propRow.deposit, propRow.price]
      );

      await syncBookingSubtotal(tx, draftRow.id);
    });

    const state = await getDraftBookingState(userId);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bookings/items/:propertyId', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const propertyId = Number(req.params.propertyId);

    await withTransaction(async (tx) => {
      const draftRow = (
        await tx(
          "SELECT id FROM bookings WHERE user_id = $1 AND status = 'draft' ORDER BY id DESC LIMIT 1",
          [userId]
        )
      ).rows[0];

      if (!draftRow) return;
      await tx('DELETE FROM booking_items WHERE booking_id = $1 AND property_id = $2', [
        draftRow.id,
        propertyId,
      ]);
      await syncBookingSubtotal(tx, draftRow.id);
    });

    const state = await getDraftBookingState(userId);
    res.json(state);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Métodos de pago guardados (Tarjeta y SPEI)
app.get('/api/payment-methods', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const paymentMethods = await getPaymentMethodsForUser(userId);
    res.json({ paymentMethods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/payment-methods', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const {
      methodType,
      label,
      holderName,
      cardNumber,
      expMonth,
      expYear,
      bankName,
      clabeOrAccount,
      setDefault = false,
    } = req.body || {};

    if (!holderName?.trim()) {
      return res.status(400).json({ error: 'El nombre del titular es obligatorio.' });
    }

    let brand;
    let last4;
    let parsedMonth = null;
    let parsedYear = null;
    const normalizedType = methodType === 'card' ? 'card' : 'SPEI';

    if (normalizedType === 'card') {
      const digits = String(cardNumber || '').replace(/\D/g, '');
      if (digits.length < 15 || digits.length > 16) {
        return res.status(400).json({ error: 'El número de tarjeta debe tener 15 o 16 dígitos.' });
      }
      parsedMonth = Number(expMonth);
      parsedYear = Number(expYear);
      if (parsedYear < 100) parsedYear += 2000;
      if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
        return res.status(400).json({ error: 'Mes de expiración inválido (01-12).' });
      }
      if (!Number.isInteger(parsedYear) || parsedYear < 2025) {
        return res.status(400).json({ error: 'Año de expiración inválido o tarjeta vencida.' });
      }
      brand = detectCardBrand(digits);
      last4 = digits.slice(-4);
    } else {
      if (!bankName?.trim()) {
        return res.status(400).json({ error: 'Selecciona el banco para transferencia SPEI.' });
      }
      const digits = String(clabeOrAccount || '').replace(/\D/g, '');
      if (digits.length < 4) {
        return res.status(400).json({ error: 'Ingresa al menos los últimos 4 dígitos de tu cuenta/CLABE.' });
      }
      brand = bankName.trim();
      last4 = digits.slice(-4);
    }

    const createdMethod = await withTransaction(async (tx) => {
      if (setDefault) {
        await tx('UPDATE payment_methods SET is_default = FALSE WHERE user_id = $1', [userId]);
      }
      const finalLabel =
        label?.trim() || (normalizedType === 'card' ? `${brand} •••• ${last4}` : `Cuenta ${brand}`);
      const inserted = await tx(
        `INSERT INTO payment_methods (
           user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, bank_name, is_default
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          userId,
          normalizedType,
          finalLabel,
          brand,
          last4,
          holderName.trim(),
          parsedMonth,
          parsedYear,
          bankName?.trim() || null,
          Boolean(setDefault),
        ]
      );
      return mapPaymentMethod(inserted.rows[0]);
    });

    const paymentMethods = await getPaymentMethodsForUser(userId);
    res.status(201).json({ paymentMethod: createdMethod, paymentMethods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/payment-methods/:id/default', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const id = Number(req.params.id);
    await withTransaction(async (tx) => {
      await tx('UPDATE payment_methods SET is_default = FALSE WHERE user_id = $1', [userId]);
      await tx('UPDATE payment_methods SET is_default = TRUE WHERE id = $1 AND user_id = $2', [
        id,
        userId,
      ]);
    });
    const paymentMethods = await getPaymentMethodsForUser(userId);
    res.json({ paymentMethods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/payment-methods/:id', async (req, res) => {
  try {
    const userId = await resolveUserId(req.query.userId);
    const id = Number(req.params.id);
    await query('DELETE FROM payment_methods WHERE id = $1 AND user_id = $2', [id, userId]);
    const paymentMethods = await getPaymentMethodsForUser(userId);
    res.json({ paymentMethods });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings/checkout', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const paymentMethod = req.body?.paymentMethod === 'card' ? 'card' : 'SPEI';
    const paymentMethodId = req.body?.paymentMethodId ? Number(req.body.paymentMethodId) : null;
    const savePaymentMethod = Boolean(req.body?.savePaymentMethod);
    const cardDetails = req.body?.cardDetails || {};
    const speiDetails = req.body?.speiDetails || {};

    const receipt = await withTransaction(async (tx) => {
      const draftRow = (
        await tx(
          "SELECT id, subtotal_deposit FROM bookings WHERE user_id = $1 AND status = 'draft' ORDER BY id DESC LIMIT 1",
          [userId]
        )
      ).rows[0];

      if (!draftRow) {
        throw new Error('No hay apartados pendientes por confirmar');
      }

      const itemsCountRes = await tx(
        'SELECT COUNT(*)::int AS total FROM booking_items WHERE booking_id = $1',
        [draftRow.id]
      );
      if (itemsCountRes.rows[0].total === 0) {
        throw new Error('Tu carrito de apartado está vacío');
      }

      const subtotal = await syncBookingSubtotal(tx, draftRow.id);
      let usedPaymentMethodId = paymentMethodId;
      let providerBrand = paymentMethod === 'card' ? 'Tarjeta' : 'SPEI';
      let last4 = null;
      let bankName = null;
      let clabeDestination = paymentMethod === 'SPEI' ? UNIHABITAT_CLABE : null;
      let trackingKey = null;
      let installments = 1;

      if (usedPaymentMethodId) {
        const pmRow = (
          await tx('SELECT * FROM payment_methods WHERE id = $1 AND user_id = $2', [
            usedPaymentMethodId,
            userId,
          ])
        ).rows[0];
        if (!pmRow) throw new Error('El método de pago seleccionado no existe');
        if (pmRow.method_type !== paymentMethod) {
          throw new Error('El método de pago guardado no coincide con la modalidad elegida');
        }
        providerBrand = pmRow.brand;
        last4 = pmRow.last4;
        bankName = pmRow.bank_name || pmRow.brand;
      }

      if (paymentMethod === 'card') {
        installments = [1, 3, 6].includes(Number(cardDetails.installments))
          ? Number(cardDetails.installments)
          : 1;

        if (!usedPaymentMethodId) {
          const digits = String(cardDetails.cardNumber || '').replace(/\D/g, '');
          const holder = String(cardDetails.holderName || '').trim();
          const cvv = String(cardDetails.cvv || '').replace(/\D/g, '');
          let expMonth = Number(cardDetails.expMonth);
          let expYear = Number(cardDetails.expYear);
          if (expYear < 100) expYear += 2000;

          if (!holder) throw new Error('Ingresa el nombre del titular de la tarjeta.');
          if (digits.length < 15 || digits.length > 16) {
            throw new Error('Número de tarjeta inválido (debe tener 15 o 16 dígitos).');
          }
          if (!Number.isInteger(expMonth) || expMonth < 1 || expMonth > 12) {
            throw new Error('Mes de expiración inválido (01-12).');
          }
          if (!Number.isInteger(expYear) || expYear < 2025) {
            throw new Error('Año de expiración inválido.');
          }
          if (cvv.length < 3 || cvv.length > 4) {
            throw new Error('CVV inválido (3 o 4 dígitos).');
          }

          providerBrand = detectCardBrand(digits);
          last4 = digits.slice(-4);

          if (savePaymentMethod) {
            const savedPm = await tx(
              `INSERT INTO payment_methods (
                 user_id, method_type, label, brand, last4, holder_name, exp_month, exp_year, is_default
               )
               VALUES ($1, 'card', $2, $3, $4, $5, $6, $7, FALSE)
               RETURNING id`,
              [userId, `${providerBrand} •••• ${last4}`, providerBrand, last4, holder, expMonth, expYear]
            );
            usedPaymentMethodId = Number(savedPm.rows[0].id);
          }
        } else {
          const cvv = String(cardDetails.cvv || '').replace(/\D/g, '');
          if (cvv.length < 3 || cvv.length > 4) {
            throw new Error('Ingresa el CVV (3 o 4 dígitos) para autorizar tu tarjeta guardada.');
          }
        }
        trackingKey = `AUTH-${Math.floor(100000 + Math.random() * 900000)}`;
      } else {
        bankName = String(speiDetails.bankName || bankName || '').trim();
        if (!bankName) {
          throw new Error('Selecciona el banco desde el cual realizas tu transferencia SPEI.');
        }
        providerBrand = bankName;
        const senderAccount = String(speiDetails.senderLast4 || '').replace(/\D/g, '');
        if (!last4 && senderAccount.length >= 4) {
          last4 = senderAccount.slice(-4);
        }
        trackingKey =
          String(speiDetails.trackingKey || '').trim() ||
          `SPEI-${Date.now().toString().slice(-8)}`;

        if (!usedPaymentMethodId && savePaymentMethod && last4) {
          const savedPm = await tx(
            `INSERT INTO payment_methods (
               user_id, method_type, label, brand, last4, holder_name, bank_name, is_default
             )
             VALUES ($1, 'SPEI', $2, $3, $4, $5, $6, FALSE)
             RETURNING id`,
            [
              userId,
              `Cuenta ${bankName}`,
              bankName,
              last4,
              String(speiDetails.holderName || 'Titular').trim(),
              bankName,
            ]
          );
          usedPaymentMethodId = Number(savedPm.rows[0].id);
        }
      }

      const referenceCode = `UH-${paymentMethod === 'card' ? 'CARD' : 'SPEI'}-${Date.now()
        .toString()
        .slice(-6)}`;

      const updated = await tx(
        `UPDATE bookings
         SET status = 'paid_escrow',
             payment_method = $1,
             spei_reference = $2,
             subtotal_deposit = $3,
             paid_at = NOW()
         WHERE id = $4
         RETURNING id, status, payment_method, spei_reference, subtotal_deposit, paid_at`,
        [paymentMethod, referenceCode, subtotal, draftRow.id]
      );

      const paymentRes = await tx(
        `INSERT INTO payments (
           booking_id, user_id, payment_method_id, method_type, provider_brand,
           last4, bank_name, clabe_destination, tracking_key, reference_code,
           installments, amount, commission_amount, status, confirmed_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 0, 'authorized_escrow', NOW())
         RETURNING *`,
        [
          draftRow.id,
          userId,
          usedPaymentMethodId,
          paymentMethod,
          providerBrand,
          last4,
          bankName,
          clabeDestination,
          trackingKey,
          referenceCode,
          installments,
          subtotal,
        ]
      );

      return {
        ...updated.rows[0],
        paymentId: Number(paymentRes.rows[0].id),
        providerBrand,
        last4,
        bankName,
        clabeDestination,
        trackingKey,
        installments,
        amount: subtotal,
      };
    });

    const [state, paymentMethods] = await Promise.all([
      getDraftBookingState(userId),
      getPaymentMethodsForUser(userId),
    ]);
    res.json({ receipt, paymentMethods, ...state });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Perfil de usuario
app.patch('/api/profile', async (req, res) => {
  try {
    const userId = await resolveUserId(req.body?.userId);
    const { fullName, faculty, phone, campusCode } = req.body || {};

    let campusId = null;
    if (campusCode) {
      const c = await query('SELECT id FROM campuses WHERE code = $1 LIMIT 1', [campusCode]);
      campusId = c.rows[0]?.id || null;
    }

    const cleanName = fullName?.trim();
    const initials = cleanName
      ? cleanName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('')
      : null;

    const { rows } = await query(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           initials = COALESCE($2, initials),
           faculty = COALESCE($3, faculty),
           phone = COALESCE($4, phone),
           campus_id = COALESCE($5, campus_id),
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, full_name, initials, email, role, faculty, campus_id, phone,
                 is_verified_student, is_verified_landlord, deposit_protection_active`,
      [cleanName || null, initials, faculty?.trim() || null, phone?.trim() || null, campusId, userId]
    );

    const u = rows[0];
    res.json({
      user: {
        id: Number(u.id),
        fullName: u.full_name,
        initials: u.initials,
        email: u.email,
        role: u.role,
        faculty: u.faculty,
        campusId: u.campus_id ? Number(u.campus_id) : null,
        phone: u.phone,
        isVerifiedStudent: Boolean(u.is_verified_student),
        isVerifiedLandlord: Boolean(u.is_verified_landlord),
        depositProtectionActive: Boolean(u.deposit_protection_active),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Newsletter
app.post('/api/newsletter', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const campusCode = req.body?.campusCode?.trim();
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
    }

    let campusId = null;
    if (campusCode) {
      const c = await query('SELECT id FROM campuses WHERE code = $1 LIMIT 1', [campusCode]);
      campusId = c.rows[0]?.id || null;
    }

    const { rows } = await query(
      `INSERT INTO newsletter_subscribers (email, campus_id, is_active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (email) DO UPDATE
         SET campus_id = COALESCE(EXCLUDED.campus_id, newsletter_subscribers.campus_id),
             is_active = TRUE
       RETURNING id, email, campus_id, subscribed_at`,
      [email, campusId]
    );
    res.status(201).json({ subscriber: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Consultas a propiedades
app.post('/api/inquiries', async (req, res) => {
  try {
    const studentId = await resolveUserId(req.body?.userId);
    const propertyId = Number(req.body?.propertyId);
    const message = String(req.body?.message || '').trim();
    if (!Number.isInteger(propertyId) || !message) {
      return res.status(400).json({ error: 'Propiedad y mensaje son obligatorios.' });
    }

    const { rows } = await query(
      `INSERT INTO property_inquiries (property_id, student_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, property_id, student_id, message, status, created_at`,
      [propertyId, studentId, message]
    );
    res.status(201).json({ inquiry: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDatabase()
  .then(async () => {
    const info = await getDbInfo();
    app.listen(PORT, () => {
      console.log(`API BuscandoHogar escuchando en http://localhost:${PORT} (${info.engine})`);
    });
  })
  .catch((err) => {
    console.error('Error al iniciar API:', err);
    process.exit(1);
  });
