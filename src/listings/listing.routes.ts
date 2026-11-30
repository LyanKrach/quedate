// Rutas HTTP de la funcionalidad "listings".
// Valida entradas con Zod, llama al repositorio y responde con el código HTTP adecuado.
import { Router, type Response } from 'express';
import pg from 'pg';
import { z } from 'zod';
import { CreateListingInput, ListingListQuery, UpdateListingInput } from './listing.model.ts';
import type { ListingRepository } from './listing.repository.ts';

const IdParam = z.coerce.number().int().positive('Listing ID must be a positive integer');

/** Traduce errores de restricciones de PostgreSQL a códigos HTTP sin filtrar detalles internos. */
function handleDatabaseError(error: unknown, res: Response): boolean {
  if (!(error instanceof pg.DatabaseError)) {
    return false;
  }

  switch (error.code) {
    case '23503': {
      if (error.constraint === 'bookings_listing_id_fkey') {
        res.status(409).json({ error: 'Listing cannot be deleted while it has bookings' });
        return true;
      }
      res.status(422).json({ error: 'Referenced host does not exist' });
      return true;
    }
    case '23514':
      res.status(400).json({ error: 'Listing data violates database constraints' });
      return true;
    case '23502':
      res.status(400).json({ error: 'Missing required listing field' });
      return true;
    case '22003':
    case '22P02':
      res.status(400).json({ error: 'Invalid numeric value' });
      return true;
    default:
      return false;
  }
}

export function createListingRouter(listings: ListingRepository): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { limit, offset } = ListingListQuery.parse(req.query);
    res.json(await listings.list(limit, offset));
  });

  router.get('/:id', async (req, res) => {
    const listing = await listings.findById(IdParam.parse(req.params.id));
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    res.json(listing);
  });

  router.post('/', async (req, res) => {
    const input = CreateListingInput.parse(req.body);
    try {
      const created = await listings.create(input);
      res.status(201).json(created);
    } catch (error) {
      if (handleDatabaseError(error, res)) return;
      throw error;
    }
  });

  router.patch('/:id', async (req, res) => {
    const id = IdParam.parse(req.params.id);
    const input = UpdateListingInput.parse(req.body);
    try {
      const updated = await listings.update(id, input);
      if (!updated) {
        res.status(404).json({ error: 'Listing not found' });
        return;
      }
      res.json(updated);
    } catch (error) {
      if (handleDatabaseError(error, res)) return;
      throw error;
    }
  });

  router.delete('/:id', async (req, res) => {
    const id = IdParam.parse(req.params.id);
    try {
      const removed = await listings.remove(id);
      if (!removed) {
        res.status(404).json({ error: 'Listing not found' });
        return;
      }
      res.status(204).end();
    } catch (error) {
      if (handleDatabaseError(error, res)) return;
      throw error;
    }
  });

  return router;
}
