import 'dotenv/config';
import { getDbInfo, initDatabase, query } from './db.js';

async function main() {
  await initDatabase();
  const info = await getDbInfo();

  const tables = [
    'campuses',
    'property_categories',
    'users',
    'properties',
    'amenities',
    'property_amenities',
    'favorites',
    'bookings',
    'booking_items',
    'verification_requests',
    'tips',
    'testimonials',
    'newsletter_subscribers',
    'property_inquiries',
    'payment_methods',
    'payments',
  ];

  const counts = {};
  for (const table of tables) {
    const { rows } = await query(`SELECT COUNT(*)::int AS total FROM ${table}`);
    counts[table] = rows[0].total;
  }

  console.log('Base de datos inicializada:', info);
  console.table(counts);
  process.exit(0);
}

main().catch((err) => {
  console.error('Error al inicializar la base de datos:', err);
  process.exit(1);
});
