import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig, loadEnvConfig } from '../../src/shared/config.ts';

describe('configuración por entorno y logger (H2.2)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDebug = process.env.DEBUG;

  afterEach(() => {
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;

    if (originalDebug === undefined) delete process.env.DEBUG;
    else process.env.DEBUG = originalDebug;

    vi.restoreAllMocks();
    vi.resetModules();
  });

  it('usa valores por defecto seguros para desarrollo cuando faltan variables', () => {
    const env = loadEnvConfig({});
    expect(env).toEqual({
      nodeEnv: 'development',
      port: 3000,
      debug: true,
      isProduction: false,
    });
  });

  it('desactiva debug en producción incluso si DEBUG=true', () => {
    const env = loadEnvConfig({ NODE_ENV: 'production', DEBUG: 'true', PORT: '8080' });
    expect(env).toEqual({
      nodeEnv: 'production',
      port: 8080,
      debug: false,
      isProduction: true,
    });
  });

  it('exige DATABASE_URL en loadConfig', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
    const cfg = loadConfig({ DATABASE_URL: 'postgres://app:app@localhost:5433/app' });
    expect(cfg.databaseUrl).toBe('postgres://app:app@localhost:5433/app');
  });

  it('en producción no emite mensajes DEBUG pero sí INFO y ERROR', async () => {
    process.env.NODE_ENV = 'production';
    process.env.DEBUG = 'true';
    vi.resetModules();

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { logger } = await import('../../src/shared/logger.ts');
    logger.debug('mensaje interno de depuración');
    logger.info('servidor iniciado');
    logger.error('fallo controlado');

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy.mock.calls[0]?.[0]).toContain('INFO  servidor iniciado');
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]?.[0]).toContain('ERROR fallo controlado');
  });

  it('en desarrollo sí emite mensajes DEBUG junto con INFO y ERROR', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.DEBUG;
    vi.resetModules();

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { logger } = await import('../../src/shared/logger.ts');
    logger.debug('GET /api/listings');
    logger.info('servidor iniciado');
    logger.error('fallo controlado');

    expect(logSpy).toHaveBeenCalledTimes(2);
    expect(logSpy.mock.calls[0]?.[0]).toContain('DEBUG GET /api/listings');
    expect(logSpy.mock.calls[1]?.[0]).toContain('INFO  servidor iniciado');
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });
});
