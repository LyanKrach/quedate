// Historia H5.2 · Log de operaciones con descriptores de archivo (Unidad 3).
//
// Log "append-only" (solo se agrega al final) donde cada operación de escritura
// de la API (crear, editar, borrar) deja una línea JSON en data/operaciones.log.
//
// Se abre el archivo UNA sola vez con `open` de 'node:fs/promises' en modo 'a'
// (append) para obtener un FileHandle con su descriptor de archivo (handle.fd),
// se escribe cada operación con `handle.write(...)` y se cierra con `handle.close()`
// al apagar el servidor (src/app/server.ts).
import { mkdir, open, type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import { logger } from './logger.ts';

export type OperationLogEntry = {
  action: string;
  entity: string;
  id?: number;
};

export type OperationLog = {
  readonly fd?: number;
  write(entry: OperationLogEntry): Promise<void>;
  close(): Promise<void>;
};

/**
 * Abre un log de operaciones append-only y devuelve su manejador con el descriptor
 * de archivo abierto una única vez hasta que se llame a `close()`.
 */
export async function openOperationLog(filePath: string): Promise<OperationLog> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const handle: FileHandle = await open(filePath, 'a');
  const fd = handle.fd;
  logger.info(`Operation log opened at ${filePath} (fd=${fd})`);

  let closed = false;
  let pendingWrite: Promise<void> = Promise.resolve();

  return {
    fd,
    write(entry: OperationLogEntry): Promise<void> {
      if (closed) {
        return Promise.reject(new Error('Operation log is closed'));
      }

      const payload: { timestamp: string; action: string; entity: string; id?: number } = {
        timestamp: new Date().toISOString(),
        action: entry.action,
        entity: entry.entity,
      };
      if (entry.id !== undefined) {
        payload.id = entry.id;
      }
      const line = `${JSON.stringify(payload)}\n`;

      // Serializamos las escrituras para preservar el orden de llegada en el archivo.
      const next = pendingWrite.then(async () => {
        if (closed) {
          throw new Error('Operation log is closed');
        }
        await handle.write(line, null, 'utf8');
      });
      pendingWrite = next.catch(() => {});
      return next;
    },
    async close(): Promise<void> {
      if (closed) return;
      await pendingWrite.catch(() => {});
      closed = true;
      await handle.close();
      logger.info(`Operation log closed (fd=${fd})`);
    },
  };
}
