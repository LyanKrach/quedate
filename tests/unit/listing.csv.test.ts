import { describe, expect, it } from 'vitest';
import {
  CsvFormatError,
  escapeCsvField,
  formatListingsCsv,
  importListingsFromCsv,
  LISTING_CSV_HEADERS,
  parseCsvRecords,
} from '../../src/listings/listing.csv.ts';
import type { CreateListingInput, Listing } from '../../src/listings/listing.model.ts';

function makeListing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: 1,
    hostId: 7,
    title: 'Apartamento en Altamira',
    description: null,
    city: 'Caracas',
    latitude: 10.496,
    longitude: -66.853,
    pricePerNight: 95,
    guestCapacity: 3,
    createdAt: '2026-01-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('listing.csv (H5.3)', () => {
  it('escapa comas, comillas dobles, saltos de línea y nulos según RFC 4180', () => {
    expect(escapeCsvField(null)).toBe('');
    expect(escapeCsvField(undefined)).toBe('');
    expect(escapeCsvField('Caracas')).toBe('Caracas');
    expect(escapeCsvField('Casa, jardín')).toBe('"Casa, jardín"');
    expect(escapeCsvField('Loft "VIP"')).toBe('"Loft ""VIP"""');
    expect(escapeCsvField('Línea 1\nLínea 2')).toBe('"Línea 1\nLínea 2"');
  });

  it('genera CSV con encabezado completo y filas escapadas', () => {
    const csv = formatListingsCsv([
      makeListing({
        id: 42,
        title: 'Posada "El Sol", Mérida',
        description: 'Vista\nal pico',
      }),
    ]);

    const lines = parseCsvRecords(csv);
    expect(lines).toHaveLength(2);
    expect(lines[0]!.fields).toEqual([...LISTING_CSV_HEADERS]);
    expect(lines[1]!.fields).toEqual([
      '42',
      '7',
      'Posada "El Sol", Mérida',
      'Vista\nal pico',
      'Caracas',
      '10.496',
      '-66.853',
      '95',
      '3',
      '2026-01-15T12:00:00.000Z',
    ]);
  });

  it('omite líneas vacías y calcula los números de línea exactos', () => {
    const csv = [
      'hostId,title,city,pricePerNight,guestCapacity',
      '',
      '1,"Casa\ncon patio",Mérida,70,4',
      '1,Estudio,Valencia,55,2',
      '',
    ].join('\n');

    const records = parseCsvRecords(csv);
    expect(records).toHaveLength(3);
    expect(records[0]!.line).toBe(1);
    expect(records[1]!.line).toBe(3);
    expect(records[2]!.line).toBe(5);
  });

  it('lanza CsvFormatError si el CSV está vacío o faltan columnas obligatorias', async () => {
    const repo = {
      async create(input: CreateListingInput): Promise<Listing> {
        return makeListing(input);
      },
    };

    await expect(importListingsFromCsv('   \n', repo)).rejects.toThrow(CsvFormatError);
    await expect(importListingsFromCsv('hostId,title\n1,Casa\n', repo)).rejects.toThrow(
      /Missing required CSV columns/,
    );
  });

  it('importa filas válidas y reporta errores línea por línea sin insertar las inválidas', async () => {
    const insertedItems: CreateListingInput[] = [];
    const repo = {
      async create(input: CreateListingInput): Promise<Listing> {
        insertedItems.push(input);
        return makeListing({ ...input, id: insertedItems.length });
      },
    };

    const csv = [
      'hostId,title,description,city,latitude,longitude,pricePerNight,guestCapacity',
      '1,"Casa, bonita","Con ""wifi""",Caracas,10.5,-66.9,85,4',
      '1,,Sin titulo,Caracas,10.5,-66.9,85,4',
      '1,Apartamento,,Valencia,,, -15,2',
      '2,Cabaña,,Mérida,,,120,6',
    ].join('\n');

    const result = await importListingsFromCsv(csv, repo);

    expect(result.totalRows).toBe(4);
    expect(result.inserted).toBe(2);
    expect(result.errorCount).toBe(2);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]!.line).toBe(3);
    expect(result.errors[0]!.reason).toMatch(/title/i);
    expect(result.errors[1]!.line).toBe(4);
    expect(result.errors[1]!.reason).toMatch(/pricePerNight/i);
    expect(insertedItems).toHaveLength(2);
  });
});
