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

async function createTestHost(email = 'ana@example.com'): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO users (nombre, email, password_hash, rol)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ['Ana Host', email, 'hash', 'anfitrion'],
  );
  return rows[0]!.id;
}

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

  it('GET /api/listings returns 200 with a list and supports pagination', async () => {
    const emptyRes = await request(app).get('/api/listings');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual([]);

    const hostId = await createTestHost();

    await pool.query(
      `INSERT INTO listings (host_id, titulo, ciudad, precio_noche, capacidad_huespedes)
       VALUES ($1, $2, $3, $4, $5), ($1, $6, $7, $8, $9)`,
      [hostId, 'Cabana en la montana', 'Merida', 85, 4, 'Apartamento centrico', 'Caracas', 110, 2],
    );

    const listRes = await request(app).get('/api/listings');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    expect(listRes.body[0]).toMatchObject({
      hostId,
      title: 'Apartamento centrico',
      city: 'Caracas',
      pricePerNight: 110,
      guestCapacity: 2,
    });

    const pageRes = await request(app).get('/api/listings?limit=1&offset=1');
    expect(pageRes.status).toBe(200);
    expect(pageRes.body).toHaveLength(1);
    expect(pageRes.body[0].title).toBe('Cabana en la montana');
  });

  it('GET /api/listings returns 400 when pagination params are invalid', async () => {
    const res = await request(app).get('/api/listings?limit=0');
    expect(res.status).toBe(400);
    expect(res.body.issues).toBeDefined();
  });

  it('GET /api/listings/:id returns 200 when listing exists and 404 when missing', async () => {
    const notFound = await request(app).get('/api/listings/999999');
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({ error: 'Listing not found' });

    const hostId = await createTestHost();
    const created = await request(app).post('/api/listings').send({
      hostId,
      title: 'Casa frente al mar',
      city: 'Margarita',
      pricePerNight: 140,
      guestCapacity: 6,
    });
    expect(created.status).toBe(201);

    const found = await request(app).get(`/api/listings/${created.body.id}`);
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({
      id: created.body.id,
      hostId,
      title: 'Casa frente al mar',
      city: 'Margarita',
      pricePerNight: 140,
      guestCapacity: 6,
    });
  });

  it('POST /api/listings creates a listing (201) and validates input (400) and host FK (422)', async () => {
    const hostId = await createTestHost();

    const created = await request(app).post('/api/listings').send({
      hostId,
      title: 'Loft moderno',
      description: 'Cerca del metro',
      city: 'Valencia',
      latitude: 10.162,
      longitude: -68.007,
      pricePerNight: 75,
      guestCapacity: 2,
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      hostId,
      title: 'Loft moderno',
      description: 'Cerca del metro',
      city: 'Valencia',
      latitude: 10.162,
      longitude: -68.007,
      pricePerNight: 75,
      guestCapacity: 2,
    });
    expect(typeof created.body.id).toBe('number');
    expect(typeof created.body.createdAt).toBe('string');

    const invalid = await request(app).post('/api/listings').send({
      hostId,
      title: '',
      city: 'Valencia',
      pricePerNight: -10,
      guestCapacity: 0,
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('Datos no válidos');
    expect(Array.isArray(invalid.body.issues)).toBe(true);

    const missingHost = await request(app).post('/api/listings').send({
      hostId: 999999,
      title: 'Casa sin anfitrion',
      city: 'Caracas',
      pricePerNight: 60,
      guestCapacity: 2,
    });
    expect(missingHost.status).toBe(422);
    expect(missingHost.body).toEqual({ error: 'Referenced host does not exist' });
  });

  it('PATCH /api/listings/:id updates a listing (200), validates input (400) and handles missing id (404)', async () => {
    const hostId = await createTestHost();
    const created = await request(app).post('/api/listings').send({
      hostId,
      title: 'Posada colonial',
      description: 'Original',
      city: 'Coro',
      pricePerNight: 55,
      guestCapacity: 3,
    });
    expect(created.status).toBe(201);
    const id = created.body.id as number;

    const updated = await request(app).patch(`/api/listings/${id}`).send({
      pricePerNight: 65,
      description: null,
    });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      id,
      title: 'Posada colonial',
      description: null,
      city: 'Coro',
      pricePerNight: 65,
      guestCapacity: 3,
    });

    const invalid = await request(app).patch(`/api/listings/${id}`).send({
      pricePerNight: 0,
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.issues).toBeDefined();

    const notFound = await request(app).patch('/api/listings/999999').send({
      title: 'No existe',
    });
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({ error: 'Listing not found' });
  });

  it('DELETE /api/listings/:id deletes a listing (204) and returns 404 when missing', async () => {
    const hostId = await createTestHost();
    const created = await request(app).post('/api/listings').send({
      hostId,
      title: 'Estudio temporal',
      city: 'Barquisimeto',
      pricePerNight: 45,
      guestCapacity: 1,
    });
    expect(created.status).toBe(201);
    const id = created.body.id as number;

    const deleted = await request(app).delete(`/api/listings/${id}`);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');

    const afterDelete = await request(app).get(`/api/listings/${id}`);
    expect(afterDelete.status).toBe(404);

    const notFound = await request(app).delete(`/api/listings/${id}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({ error: 'Listing not found' });
  });
});
