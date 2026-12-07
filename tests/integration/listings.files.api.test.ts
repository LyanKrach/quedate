// Pruebas de integración para H5.2 (log de operaciones y respaldo JSON) y H5.3 (CSV).
// Corren contra PostgreSQL real (app_test) usando archivos temporales (nunca tocan data/).
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app/create-app.ts';
import { parseCsvRecords } from '../../src/listings/listing.csv.ts';
import { createPool } from '../../src/shared/db.ts';
import { openOperationLog, type OperationLog } from '../../src/shared/operation-log.ts';

try {
  process.loadEnvFile('.env');
} catch {
  // En CI no hay .env.
}

const pool = createPool(process.env.TEST_DATABASE_URL!);

async function createTestHost(email = 'host@example.com'): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO users (nombre, email, password_hash, rol)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    ['Ana Host', email, 'hash', 'anfitrion'],
  );
  return rows[0]!.id;
}

describe('API /api/listings files, log, backup & CSV (H5.2 & H5.3)', () => {
  let tempDir = '';
  let logPath = '';
  let operationLog: OperationLog;

  beforeEach(async () => {
    await pool.query('TRUNCATE listings, users RESTART IDENTITY CASCADE');
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'quedate-int-'));
    logPath = path.join(tempDir, 'operaciones.log');
    operationLog = await openOperationLog(logPath);
  });

  afterEach(async () => {
    await operationLog.close();
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it('registra en el log solo las escrituras exitosas y genera respaldo JSON', async () => {
    const app = createApp({ pool, operationLog, backupDir: tempDir });
    const hostId = await createTestHost();

    // 1. Creación exitosa -> se registra
    const created = await request(app).post('/api/listings').send({
      hostId,
      title: 'Casa en Choroní',
      description: 'Cerca de la playa',
      city: 'Maracay',
      pricePerNight: 110,
      guestCapacity: 4,
    });
    expect(created.status).toBe(201);
    const id = created.body.id as number;

    // 2. Creación fallida por FK (422) -> NO se registra
    const failedFk = await request(app).post('/api/listings').send({
      hostId: 999999,
      title: 'Sin anfitrión',
      city: 'Caracas',
      pricePerNight: 50,
      guestCapacity: 2,
    });
    expect(failedFk.status).toBe(422);

    // 3. Actualización exitosa -> se registra
    const updated = await request(app).patch(`/api/listings/${id}`).send({ pricePerNight: 125 });
    expect(updated.status).toBe(200);

    // 4. Respaldo JSON -> genera archivo en tempDir y se registra
    const backup = await request(app).post('/api/listings/backup');
    expect(backup.status).toBe(201);
    expect(backup.body.count).toBe(1);

    const backupJson = JSON.parse(await readFile(backup.body.filePath as string, 'utf8')) as Array<{
      id: number;
      title: string;
      pricePerNight: number;
    }>;
    expect(backupJson).toHaveLength(1);
    expect(backupJson[0]).toMatchObject({ id, title: 'Casa en Choroní', pricePerNight: 125 });

    // 5. Eliminación exitosa -> se registra; eliminación 404 -> NO se registra
    const deleted = await request(app).delete(`/api/listings/${id}`);
    expect(deleted.status).toBe(204);
    const notFoundDelete = await request(app).delete(`/api/listings/${id}`);
    expect(notFoundDelete.status).toBe(404);

    await operationLog.close();
    const lines = (await readFile(logPath, 'utf8')).trimEnd().split('\n');
    expect(lines).toHaveLength(4);
    const entries = lines.map((line) => JSON.parse(line) as { action: string; entity: string; id?: number });
    expect(entries).toEqual([
      expect.objectContaining({ action: 'create', entity: 'listing', id }),
      expect.objectContaining({ action: 'update', entity: 'listing', id }),
      expect.objectContaining({ action: 'backup', entity: 'listing' }),
      expect.objectContaining({ action: 'delete', entity: 'listing', id }),
    ]);
  });

  it('exporta CSV válido según RFC 4180 con todos los alojamientos', async () => {
    const app = createApp({ pool, operationLog, backupDir: tempDir });
    const hostId = await createTestHost();

    await request(app).post('/api/listings').send({
      hostId,
      title: 'Posada "El Sol", Mérida',
      description: 'Vista\na la sierra',
      city: 'Mérida',
      latitude: 8.589,
      longitude: -71.156,
      pricePerNight: 95,
      guestCapacity: 3,
    });

    const res = await request(app).get('/api/listings/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');

    const records = parseCsvRecords(res.text);
    expect(records).toHaveLength(2);
    expect(records[0]!.fields).toEqual([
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
    ]);
    expect(records[1]!.fields[2]).toBe('Posada "El Sol", Mérida');
    expect(records[1]!.fields[3]).toBe('Vista\na la sierra');
  });

  it(
    'importa 1.000 filas CSV reportando errores línea por línea e inserta solo las válidas',
    { timeout: 20_000 },
    async () => {
      const app = createApp({ pool, operationLog, backupDir: tempDir });
      const hostId = await createTestHost();

      const lines: string[] = [
        'hostId,title,description,city,latitude,longitude,pricePerNight,guestCapacity',
      ];

      // Generamos 1.000 filas de datos (líneas 2 a 1001) con 5 errores intencionales.
      for (let i = 1; i <= 1000; i += 1) {
        if (i === 5) {
          // Línea 6: título vacío
          lines.push(`${hostId},,Sin título,Caracas,10.5,-66.9,80,2`);
        } else if (i === 120) {
          // Línea 121: precio negativo
          lines.push(`${hostId},Casa inválida,,Valencia,10.1,-68.0,-25,2`);
        } else if (i === 350) {
          // Línea 351: anfitrión inexistente (FK 23503)
          lines.push(`999999,Casa sin host,,Mérida,8.5,-71.1,60,3`);
        } else if (i === 700) {
          // Línea 701: latitud fuera de rango (> 90)
          lines.push(`${hostId},Casa en polo,,Margarita,120.5,-63.8,90,4`);
        } else if (i === 999) {
          // Línea 1000: número incorrecto de columnas
          lines.push(`${hostId},Solo tres columnas,Caracas`);
        } else {
          lines.push(
            `${hostId},"Alojamiento #${i}, cómodo",Descripción ${i},Caracas,10.5,-66.9,${50 + (i % 100)},${1 + (i % 6)}`,
          );
        }
      }

      const importRes = await request(app)
        .post('/api/listings/import')
        .set('Content-Type', 'text/csv')
        .send(lines.join('\n'));

      expect(importRes.status).toBe(200);
      expect(importRes.body.totalRows).toBe(1000);
      expect(importRes.body.inserted).toBe(995);
      expect(importRes.body.errorCount).toBe(5);
      expect(importRes.body.errors).toEqual([
        { line: 6, reason: expect.stringMatching(/title/i) },
        { line: 121, reason: expect.stringMatching(/pricePerNight/i) },
        { line: 351, reason: 'Referenced host does not exist' },
        { line: 701, reason: expect.stringMatching(/latitude/i) },
        { line: 1000, reason: 'Expected 8 columns, got 3' },
      ]);

      const { rows } = await pool.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM listings');
      expect(Number(rows[0]!.total)).toBe(995);

      // Exporta y reimporta en una base limpia para comprobar round-trip.
      const exportRes = await request(app).get('/api/listings/export');
      expect(exportRes.status).toBe(200);

      await pool.query('TRUNCATE listings RESTART IDENTITY CASCADE');
      const reimportRes = await request(app)
        .post('/api/listings/import')
        .set('Content-Type', 'text/csv')
        .send(exportRes.text);

      expect(reimportRes.status).toBe(200);
      expect(reimportRes.body).toEqual({
        totalRows: 995,
        inserted: 995,
        errorCount: 0,
        errors: [],
      });
    },
  );
});
