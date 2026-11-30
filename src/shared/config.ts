// Configuración por entorno (Unidad 1 · H2.2).
// Equivale a la "compilación condicional" (#ifdef) de C, pero evaluada al arrancar
// en tiempo de ejecución: el mismo código se comporta distinto según las variables de entorno.

export type EnvConfig = {
  nodeEnv: string;
  port: number;
  debug: boolean;
  isProduction: boolean;
};

export type Config = EnvConfig & {
  databaseUrl: string;
};

/** Lee las variables de entorno comunes con valores por defecto seguros para desarrollo. */
export function loadEnvConfig(env: NodeJS.ProcessEnv = process.env): EnvConfig {
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  const isProduction = nodeEnv === 'production';
  const parsedPort = Number(env.PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

  return {
    nodeEnv,
    port,
    // En producción DEBUG siempre queda desactivado, incluso si DEBUG=true está definido.
    debug: !isProduction && env.DEBUG !== 'false',
    isProduction,
  };
}

function required(name: string, env: NodeJS.ProcessEnv): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Copia .env.example a .env y revisa sus valores.`);
  }
  return value;
}

/** Carga la configuración completa de la aplicación validando las variables obligatorias. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    ...loadEnvConfig(env),
    databaseUrl: required('DATABASE_URL', env),
  };
}
