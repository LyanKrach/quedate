// Registro mínimo (historia H2.2).
// El nivel DEBUG solo se activa fuera de producción; en producción nunca se emite.
import { loadEnvConfig, type EnvConfig } from './config.ts';

function stamp(): string {
  return new Date().toISOString();
}

export type Logger = {
  info(message: string): void;
  error(message: string, error?: unknown): void;
  debug(message: string): void;
};

/** Crea un logger que respeta la configuración de entorno recibida. */
export function createLogger(envConfig: Pick<EnvConfig, 'debug'> = loadEnvConfig()): Logger {
  const debugEnabled = envConfig.debug;

  return {
    info(message: string): void {
      console.log(`${stamp()} INFO  ${message}`);
    },
    error(message: string, error?: unknown): void {
      console.error(`${stamp()} ERROR ${message}`, error ?? '');
    },
    debug(message: string): void {
      if (debugEnabled) {
        console.log(`${stamp()} DEBUG ${message}`);
      }
    },
  };
}

export const logger = createLogger();
