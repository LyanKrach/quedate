// Importación y exportación CSV de alojamientos según RFC 4180 (H5.3).
// Valida cada fila importada con CreateListingInput de listing.model.ts.
import pg from 'pg';
import type { OperationLog } from '../shared/operation-log.ts';
import { CreateListingInput, type Listing } from './listing.model.ts';
import type { ListingRepository } from './listing.repository.ts';

export const LISTING_CSV_HEADERS = [
  'id',
  'hostId',
  'title',
  'description',
  'city',
  'latitude',
  'longitude',
  'pricePerNight',
  'guestCapacity',
  'createdAt',
] as const;

const REQUIRED_IMPORT_HEADERS = [
  'hostId',
  'title',
  'city',
  'pricePerNight',
  'guestCapacity',
] as const;

export class CsvFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvFormatError';
  }
}

export type CsvRecord = {
  line: number;
  fields: string[];
};

export type CsvImportError = {
  line: number;
  reason: string;
};

export type CsvImportResult = {
  totalRows: number;
  inserted: number;
  errorCount: number;
  errors: CsvImportError[];
};

/** Escapa un valor según RFC 4180 (comillas dobles, comas y saltos de línea). */
export function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (text.includes(',') || text.includes('"') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function formatListingsCsvHeader(): string {
  return `${LISTING_CSV_HEADERS.join(',')}\n`;
}

export function formatListingCsvRow(listing: Listing): string {
  const values = LISTING_CSV_HEADERS.map((column) => escapeCsvField(listing[column]));
  return `${values.join(',')}\n`;
}

export function formatListingsCsv(listings: Listing[]): string {
  return formatListingsCsvHeader() + listings.map(formatListingCsvRow).join('');
}

/**
 * Parsea texto CSV compatible con RFC 4180 preservando el número de línea inicial (1-based)
 * de cada registro lógico y omitiendo líneas completamente vacías.
 */
export function parseCsvRecords(input: string): CsvRecord[] {
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input;
  const records: CsvRecord[] = [];

  let fields: string[] = [];
  let current = '';
  let inQuotes = false;
  let line = 1;
  let recordStartLine = 1;
  let fieldStarted = false;

  const pushRecord = () => {
    fields.push(current);
    const isEmptyLine = fields.length === 1 && fields[0] === '';
    if (!isEmptyLine) {
      records.push({ line: recordStartLine, fields });
    }
    fields = [];
    current = '';
    fieldStarted = false;
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\r') {
          if (text[i + 1] === '\n') i += 1;
          current += '\n';
          line += 1;
        } else if (ch === '\n') {
          current += '\n';
          line += 1;
        } else {
          current += ch;
        }
      }
      continue;
    }

    if (ch === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
      fieldStarted = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      pushRecord();
      line += 1;
      recordStartLine = line;
    } else {
      current += ch;
      fieldStarted = true;
    }
  }

  if (inQuotes) {
    throw new CsvFormatError(`Unclosed quoted field starting at line ${recordStartLine}`);
  }

  if (fieldStarted || fields.length > 0) {
    pushRecord();
  }

  return records;
}

function parseRequiredNumber(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return Number.NaN;
  return Number(raw);
}

function parseOptionalNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  return Number(raw);
}

type RowValidation =
  | { ok: true; data: CreateListingInput }
  | { ok: false; error: CsvImportError };

export function validateListingCsvRecord(headers: string[], record: CsvRecord): RowValidation {
  if (record.fields.length !== headers.length) {
    return {
      ok: false,
      error: {
        line: record.line,
        reason: `Expected ${headers.length} columns, got ${record.fields.length}`,
      },
    };
  }

  const rawByHeader = new Map<string, string>();
  for (let i = 0; i < headers.length; i += 1) {
    rawByHeader.set(headers[i]!, record.fields[i]!);
  }

  const descriptionRaw = rawByHeader.get('description');
  const candidate = {
    hostId: parseRequiredNumber(rawByHeader.get('hostId')),
    title: rawByHeader.get('title') ?? '',
    description: descriptionRaw === undefined || descriptionRaw.trim() === '' ? null : descriptionRaw,
    city: rawByHeader.get('city') ?? '',
    latitude: parseOptionalNumber(rawByHeader.get('latitude')),
    longitude: parseOptionalNumber(rawByHeader.get('longitude')),
    pricePerNight: parseRequiredNumber(rawByHeader.get('pricePerNight')),
    guestCapacity: parseRequiredNumber(rawByHeader.get('guestCapacity')),
  };

  const parsed = CreateListingInput.safeParse(candidate);
  if (!parsed.success) {
    const reason = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`)
      .join('; ');
    return { ok: false, error: { line: record.line, reason } };
  }

  return { ok: true, data: parsed.data };
}

function translateImportDatabaseError(error: unknown): string | null {
  if (!(error instanceof pg.DatabaseError)) return null;
  switch (error.code) {
    case '23503':
      return 'Referenced host does not exist';
    case '23514':
      return 'Listing data violates database constraints';
    case '23502':
      return 'Missing required listing field';
    case '22003':
    case '22P02':
      return 'Invalid numeric value';
    default:
      return null;
  }
}

/**
 * Importa un CSV de alojamientos validando fila por fila con Zod.
 * Las filas inválidas no se insertan y se reportan con su número de línea.
 */
export async function importListingsFromCsv(
  csvText: string,
  listings: Pick<ListingRepository, 'create'>,
  operationLog?: OperationLog,
): Promise<CsvImportResult> {
  const records = parseCsvRecords(csvText);
  if (records.length === 0) {
    throw new CsvFormatError('CSV payload is empty');
  }

  const headers = records[0]!.fields.map((header) => header.trim());
  const missingHeaders = REQUIRED_IMPORT_HEADERS.filter((required) => !headers.includes(required));
  if (missingHeaders.length > 0) {
    throw new CsvFormatError(`Missing required CSV columns: ${missingHeaders.join(', ')}`);
  }

  const dataRecords = records.slice(1);
  const errors: CsvImportError[] = [];
  let inserted = 0;

  for (const record of dataRecords) {
    const validation = validateListingCsvRecord(headers, record);
    if (!validation.ok) {
      errors.push(validation.error);
      continue;
    }

    try {
      const created = await listings.create(validation.data);
      inserted += 1;
      await operationLog?.write({ action: 'create', entity: 'listing', id: created.id });
    } catch (error) {
      const dbMessage = translateImportDatabaseError(error);
      if (dbMessage) {
        errors.push({ line: record.line, reason: dbMessage });
      } else {
        throw error;
      }
    }
  }

  return {
    totalRows: dataRecords.length,
    inserted,
    errorCount: errors.length,
    errors,
  };
}
