// Respaldo JSON de alojamientos (H5.2).
// Lee por lotes paginados para no cargar todos los registros en memoria de golpe.
import { mkdir, open } from 'node:fs/promises';
import path from 'node:path';
import type { ListingRepository } from './listing.repository.ts';

export type JsonBackupResult = {
  filePath: string;
  count: number;
};

/**
 * Exporta todos los alojamientos a un archivo JSON en disco usando paginación por lotes.
 */
export async function writeListingsJsonBackup(
  listings: Pick<ListingRepository, 'listForExport'>,
  filePath: string,
  batchSize = 500,
): Promise<JsonBackupResult> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const handle = await open(filePath, 'w');
  let count = 0;
  let offset = 0;

  try {
    await handle.write('[\n', null, 'utf8');

    while (true) {
      const batch = await listings.listForExport(batchSize, offset);
      if (batch.length === 0) break;

      for (const listing of batch) {
        const prefix = count === 0 ? '  ' : ',\n  ';
        await handle.write(`${prefix}${JSON.stringify(listing)}`, null, 'utf8');
        count += 1;
      }

      if (batch.length < batchSize) break;
      offset += batch.length;
    }

    await handle.write(count === 0 ? ']\n' : '\n]\n', null, 'utf8');
    return { filePath, count };
  } finally {
    await handle.close();
  }
}
