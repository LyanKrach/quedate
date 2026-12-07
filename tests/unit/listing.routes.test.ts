import express, { type ErrorRequestHandler } from 'express';
import pg from 'pg';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import type { CreateListingInput, Listing, UpdateListingInput } from '../../src/listings/listing.model.ts';
import type { ListingRepository } from '../../src/listings/listing.repository.ts';
import { createListingRouter } from '../../src/listings/listing.routes.ts';

function buildTestApp(repo: ListingRepository) {
  const app = express();
  app.use(express.json());
  app.use('/api/listings', createListingRouter(repo));
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(400).json({ error: 'Datos no válidos', issues: error.issues });
      return;
    }
    res.status(500).json({ error: 'Error interno del servidor' });
  };
  app.use(errorHandler);
  return app;
}

function createFakeRepo(initial: Listing[] = []): ListingRepository {
  const store = [...initial];
  let nextId = initial.length + 1;

  return {
    async list(limit = 50, offset = 0) {
      return store.slice(offset, offset + limit);
    },
    async listForExport(limit = 500, offset = 0) {
      return [...store].sort((a, b) => a.id - b.id).slice(offset, offset + limit);
    },
    async findById(id) {
      return store.find((item) => item.id === id) ?? null;
    },
    async create(input: CreateListingInput) {
      const created: Listing = {
        id: nextId++,
        hostId: input.hostId,
        title: input.title,
        description: input.description ?? null,
        city: input.city,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        pricePerNight: input.pricePerNight,
        guestCapacity: input.guestCapacity,
        createdAt: new Date().toISOString(),
      };
      store.unshift(created);
      return created;
    },
    async update(id: number, input: UpdateListingInput) {
      const index = store.findIndex((item) => item.id === id);
      if (index === -1) return null;
      const current = store[index]!;
      const updated: Listing = {
        ...current,
        ...input,
        description: input.description === undefined ? current.description : input.description,
        latitude: input.latitude === undefined ? current.latitude : input.latitude,
        longitude: input.longitude === undefined ? current.longitude : input.longitude,
      };
      store[index] = updated;
      return updated;
    },
    async remove(id: number) {
      const index = store.findIndex((item) => item.id === id);
      if (index === -1) return false;
      store.splice(index, 1);
      return true;
    },
  };
}

describe('listing.routes', () => {
  it('soporta CRUD completo (GET, POST, PATCH, DELETE)', async () => {
    const app = buildTestApp(createFakeRepo());

    const created = await request(app).post('/api/listings').send({
      hostId: 1,
      title: 'Apartamento en Altamira',
      city: 'Caracas',
      pricePerNight: 90,
      guestCapacity: 3,
    });
    expect(created.status).toBe(201);
    expect(created.body.id).toBe(1);

    const list = await request(app).get('/api/listings');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const updated = await request(app).patch('/api/listings/1').send({ pricePerNight: 120 });
    expect(updated.status).toBe(200);
    expect(updated.body.pricePerNight).toBe(120);

    const deleted = await request(app).delete('/api/listings/1');
    expect(deleted.status).toBe(204);

    const afterDelete = await request(app).get('/api/listings/1');
    expect(afterDelete.status).toBe(404);
  });

  it('devuelve 400 cuando la entrada o el id son inválidos', async () => {
    const app = buildTestApp(createFakeRepo());

    const badPost = await request(app).post('/api/listings').send({ title: '' });
    expect(badPost.status).toBe(400);
    expect(badPost.body.issues).toBeDefined();

    const badId = await request(app).get('/api/listings/abc');
    expect(badId.status).toBe(400);
  });

  it('traduce errores de restricciones de PostgreSQL a 422, 409 y 400 sin filtrar detalles', async () => {
    const repo = createFakeRepo();
    repo.create = async () => {
      const err = new pg.DatabaseError('insert or update on table "listings" violates foreign key constraint', 0, 'error');
      err.code = '23503';
      err.constraint = 'listings_host_id_fkey';
      throw err;
    };
    repo.remove = async () => {
      const err = new pg.DatabaseError('update or delete on table "listings" violates foreign key constraint', 0, 'error');
      err.code = '23503';
      err.constraint = 'bookings_listing_id_fkey';
      throw err;
    };
    repo.update = async () => {
      const err = new pg.DatabaseError('new row violates check constraint', 0, 'error');
      err.code = '23514';
      throw err;
    };

    const app = buildTestApp(repo);

    const fkRes = await request(app).post('/api/listings').send({
      hostId: 999,
      title: 'Casa',
      city: 'Mérida',
      pricePerNight: 50,
      guestCapacity: 2,
    });
    expect(fkRes.status).toBe(422);
    expect(fkRes.body).toEqual({ error: 'Referenced host does not exist' });

    const delRes = await request(app).delete('/api/listings/1');
    expect(delRes.status).toBe(409);
    expect(delRes.body).toEqual({ error: 'Listing cannot be deleted while it has bookings' });

    const checkRes = await request(app).patch('/api/listings/1').send({ pricePerNight: 10 });
    expect(checkRes.status).toBe(400);
    expect(checkRes.body).toEqual({ error: 'Listing data violates database constraints' });
  });
});