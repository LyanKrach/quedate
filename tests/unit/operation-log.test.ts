import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openOperationLog } from '../../src/shared/operation-log.ts';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'quedate-oplog-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('openOperationLog (H5.2)', () => {
  it('abre un descriptor válido, escribe líneas JSON en orden y las persiste en disco', async () => {
    const dir = await makeTempDir();
    const logPath = path.join(dir, 'nested', 'operaciones.log');

    const log = await openOperationLog(logPath);
    expect(typeof log.fd).toBe('number');
    expect(log.fd).toBeGreaterThan(2);

    await log.write({ action: 'create', entity: 'listing', id: 10 });
    await log.write({ action: 'update', entity: 'listing', id: 10 });
    await log.write({ action: 'delete', entity: 'listing', id: 10 });
    await log.close();

    const content = await readFile(logPath, 'utf8');
    const lines = content.trimEnd().split('\n');
    expect(lines).toHaveLength(3);

    const parsed = lines.map((line) => JSON.parse(line) as { timestamp: string; action: string; entity: string; id?: number });
    expect(parsed.map((item) => item.action)).toEqual(['create', 'update', 'delete']);
    expect(parsed[0]).toMatchObject({ action: 'create', entity: 'listing', id: 10 });
    expect(typeof parsed[0]!.timestamp).toBe('string');
  });

  it('rechaza escrituras después de cerrar el descriptor', async () => {
    const dir = await makeTempDir();
    const logPath = path.join(dir, 'operaciones.log');

    const log = await openOperationLog(logPath);
    await log.close();
    // Llamar close() dos veces es seguro (idempotente).
    await log.close();

    await expect(log.write({ action: 'create', entity: 'listing', id: 1 })).rejects.toThrow(/closed/i);
  });
});
