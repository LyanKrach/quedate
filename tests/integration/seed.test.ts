// Prueba de integración de la semilla contra PostgreSQL real (base app_test).
import { afterAll, describe, expect, it } from 'vitest';
import { seed } from '../../db/seed.ts';
import { createPool } from '../../src/shared/db.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI no hay .env.
}

const databaseUrl = process.env.TEST_DATABASE_URL!;
const pool = createPool(databaseUrl);

afterAll(async () => {
  await pool.end();
});

describe('Seed reproducible e idempotente (H10.3)', () => {
  it('carga 10.000 alojamientos sin FK huérfanas y es idempotente al ejecutarse dos veces', async () => {
    await seed(databaseUrl);
    await seed(databaseUrl);

    const { rows: countRows } = await pool.query<{ total: string }>(
      'SELECT count(*)::text AS total FROM listings',
    );
    expect(Number(countRows[0]?.total)).toBe(10_000);

    const { rows: orphanHosts } = await pool.query<{ total: string }>(
      `SELECT count(*)::text AS total
       FROM listings l
       LEFT JOIN users u ON u.id = l.host_id
       WHERE u.id IS NULL`,
    );
    expect(Number(orphanHosts[0]?.total)).toBe(0);

    const { rows: orphanAmenities } = await pool.query<{ total: string }>(
      `SELECT count(*)::text AS total
       FROM listing_amenities la
       LEFT JOIN listings l ON l.id = la.listing_id
       LEFT JOIN amenities a ON a.id = la.amenity_id
       WHERE l.id IS NULL OR a.id IS NULL`,
    );
    expect(Number(orphanAmenities[0]?.total)).toBe(0);
  }, 120_000);
});
