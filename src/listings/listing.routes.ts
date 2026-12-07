// Rutas HTTP de la funcionalidad "listings".
// Valida entradas con Zod, llama al repositorio y responde con el código HTTP adecuado.
import path from 'node:path';
import express, { Router, type Response } from 'express';
import pg from 'pg';
import { z } from 'zod';
import type { OperationLog } from '../shared/operation-log.ts';
import { writeListingsJsonBackup } from './listing.backup.ts';
import {
  CsvFormatError,
  formatListingCsvRow,
  formatListingsCsvHeader,
  importListingsFromCsv,
} from './listing.csv.ts';
import { CreateListingInput, ListingListQuery, UpdateListingInput } from './listing.model.ts';
import type { ListingRepository } from './listing.repository.ts';

const IdParam = z.coerce.number().int().positive('Listing ID must be a positive integer');
const CsvJsonPayload = z.object({
  csv: z.string().min(1, 'CSV content is required'),
});

const DEFAULT_BACKUP_DIR = path.resolve(import.meta.dirname, '../../data');
const EXPORT_BATCH_SIZE = 500;

export type ListingRouterOptions = {
  operationLog?: OperationLog;
  backupDir?: string;
};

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

export function createListingRouter(
  listings: ListingRepository,
  options: ListingRouterOptions = {},
): Router {
  const router = Router();
  const { operationLog, backupDir = DEFAULT_BACKUP_DIR } = options;

  router.get('/', async (req, res) => {
    const { limit, offset } = ListingListQuery.parse(req.query);
    res.json(await listings.list(limit, offset));
  });

  // Exporta todos los alojamientos en CSV por lotes (streaming) sin cargar toda la tabla en memoria.
  router.get('/export', async (_req, res) => {
    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="listings.csv"');
    res.write(formatListingsCsvHeader());

    let offset = 0;
    while (true) {
      const batch = await listings.listForExport(EXPORT_BATCH_SIZE, offset);
      if (batch.length === 0) break;

      const chunk = batch.map(formatListingCsvRow).join('');
      res.write(chunk);

      if (batch.length < EXPORT_BATCH_SIZE) break;
      offset += batch.length;
    }

    res.end();
  });

  router.post(
    '/import',
    express.text({ type: ['text/csv', 'text/plain'], limit: '5mb' }),
    express.json({ limit: '5mb' }),
    async (req, res) => {
      const csvText = typeof req.body === 'string' ? req.body : CsvJsonPayload.parse(req.body).csv;

      try {
        const result = await importListingsFromCsv(csvText, listings, operationLog);
        res.status(200).json(result);
      } catch (error) {
        if (error instanceof CsvFormatError) {
          res.status(400).json({ error: error.message });
          return;
        }
        throw error;
      }
    },
  );

  router.post('/backup', async (_req, res) => {
    const targetPath = path.join(backupDir, 'listings-backup.json');
    const result = await writeListingsJsonBackup(listings, targetPath);
    await operationLog?.write({ action: 'backup', entity: 'listing' });
    res.status(201).json(result);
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
      await operationLog?.write({ action: 'create', entity: 'listing', id: created.id });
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
      await operationLog?.write({ action: 'update', entity: 'listing', id: updated.id });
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
      await operationLog?.write({ action: 'delete', entity: 'listing', id });
      res.status(204).end();
    } catch (error) {
      if (handleDatabaseError(error, res)) return;
      throw error;
    }
  });

  return router;
}
