// Prueba de integración: la API de listings contra un PostgreSQL REAL (base app_test).
// Requisito: la base debe estar corriendo →  docker compose up -d
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app/create-app.ts';
import { createPool } from '../../src/shared/db.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI no hay .env.
}

const pool = createPool(process.env.TEST_DATABASE_URL!);
const app = createApp({ pool });

beforeEach(async () => {
  await pool.query('TRUNCATE listings, users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('API /api/listings', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/listings returns 200 with a list', async () => {
    const emptyRes = await request(app).get('/api/listings');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual([]);

    const { rows: userRows } = await pool.query<{ id: number }>(
      `INSERT INTO users (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      ['Ana Host', 'ana@example.com', 'hash', 'anfitrion'],
    );
    const hostId = userRows[0]!.id;

    await pool.query(
      `INSERT INTO listings (host_id, titulo, ciudad, precio_noche, capacidad_huespedes)
       VALUES ($1, $2, $3, $4, $5)`,
      [hostId, 'Cabana en la montana', 'Merida', 85, 4],
    );

    const listRes = await request(app).get('/api/listings');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0]).toMatchObject({
      hostId,
      title: 'Cabana en la montana',
      city: 'Merida',
      pricePerNight: 85,
      guestCapacity: 4,
    });
  });

  it('GET /api/listings/:id returns 404 when listing does not exist', async () => {
    const res = await request(app).get('/api/listings/999999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Listing not found' });
  });
});
