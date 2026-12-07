import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { writeListingsJsonBackup } from '../../src/listings/listing.backup.ts';
import type { Listing } from '../../src/listings/listing.model.ts';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'quedate-backup-'));
  tempDirs.push(dir);
  return dir;
}

function makeListing(id: number): Listing {
  return {
    id,
    hostId: 1,
    title: `Alojamiento ${id}`,
    description: id % 2 === 0 ? `Descripción ${id}` : null,
    city: 'Caracas',
    latitude: 10.5,
    longitude: -66.9,
    pricePerNight: 80 + id,
    guestCapacity: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('writeListingsJsonBackup (H5.2)', () => {
  it('genera un respaldo JSON válido paginando por lotes', async () => {
    const dir = await makeTempDir();
    const backupPath = path.join(dir, 'listings-backup.json');
    const items = [makeListing(1), makeListing(2), makeListing(3), makeListing(4), makeListing(5)];

    const result = await writeListingsJsonBackup(
      {
        async listForExport(limit = 500, offset = 0) {
          return items.slice(offset, offset + limit);
        },
      },
      backupPath,
      2,
    );

    expect(result).toEqual({ filePath: backupPath, count: 5 });
    const parsed = JSON.parse(await readFile(backupPath, 'utf8')) as Listing[];
    expect(parsed).toEqual(items);
  });

  it('genera un arreglo JSON vacío cuando no hay alojamientos', async () => {
    const dir = await makeTempDir();
    const backupPath = path.join(dir, 'empty-backup.json');

    const result = await writeListingsJsonBackup(
      {
        async listForExport() {
          return [];
        },
      },
      backupPath,
    );

    expect(result.count).toBe(0);
    expect(JSON.parse(await readFile(backupPath, 'utf8'))).toEqual([]);
  });
});
