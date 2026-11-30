// Rutas HTTP de la funcionalidad "listings".
// Valida entradas con Zod, llama al repositorio y responde con el código HTTP adecuado.
import { Router } from 'express';
import { z } from 'zod';
import { ListingListQuery } from './listing.model.ts';
import type { ListingRepository } from './listing.repository.ts';

const IdParam = z.coerce.number().int().positive();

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

  return router;
}
