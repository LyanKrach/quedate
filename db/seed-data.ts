// Generador determinista de datos semilla para Quedate (H10.3).
//
// Usa un PRNG con semilla fija (mulberry32) para que dos ejecuciones produzcan
// exactamente los mismos anfitriones, amenidades, 10.000 alojamientos y asociaciones.

export const SEED_VALUE = 0x51554544; // 'QUED' en ASCII
export const TOTAL_HOSTS = 100;
export const TOTAL_LISTINGS = 10_000;

export interface CityConfig {
  readonly name: string;
  readonly baseLat: number;
  readonly baseLng: number;
  readonly latSpread: number;
  readonly lngSpread: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly zones: readonly string[];
}

export const CITIES: readonly CityConfig[] = [
  {
    name: 'Caracas',
    baseLat: 10.4806,
    baseLng: -66.9036,
    latSpread: 0.055,
    lngSpread: 0.085,
    minPrice: 35,
    maxPrice: 220,
    zones: ['Altamira', 'Las Mercedes', 'Chacao', 'Los Palos Grandes', 'El Hatillo', 'La Castellana'],
  },
  {
    name: 'Valencia',
    baseLat: 10.162,
    baseLng: -68.0077,
    latSpread: 0.05,
    lngSpread: 0.05,
    minPrice: 25,
    maxPrice: 150,
    zones: ['El Viñedo', 'Prebo', 'La Trigaleña', 'Naguanagua', 'San Diego', 'Guataparo'],
  },
  {
    name: 'Maracay',
    baseLat: 10.2469,
    baseLng: -67.5958,
    latSpread: 0.04,
    lngSpread: 0.05,
    minPrice: 25,
    maxPrice: 140,
    zones: ['Las Delicias', 'El Castaño', 'La Soledad', 'Base Aragua', 'Calicanto', 'San Jacinto'],
  },
  {
    name: 'Mérida',
    baseLat: 8.5897,
    baseLng: -71.1561,
    latSpread: 0.05,
    lngSpread: 0.05,
    minPrice: 25,
    maxPrice: 160,
    zones: ['La Hechicera', 'El Valle', 'Belensate', 'Centro', 'La Pedregosa', 'Tabay'],
  },
  {
    name: 'Margarita',
    baseLat: 10.9577,
    baseLng: -63.8697,
    latSpread: 0.06,
    lngSpread: 0.08,
    minPrice: 40,
    maxPrice: 280,
    zones: ['Playa El Agua', 'Pampatar', 'Porlamar', 'Juan Griego', 'Playa Parguito', 'Costa Azul'],
  },
  {
    name: 'Los Roques',
    baseLat: 11.85,
    baseLng: -66.75,
    latSpread: 0.025,
    lngSpread: 0.035,
    minPrice: 90,
    maxPrice: 450,
    zones: ['Gran Roque', 'Cayo Francisquí', 'Cayo Madrisquí', 'Cayo Crasquí'],
  },
];

export const AMENITIES: readonly string[] = [
  'WiFi',
  'Aire acondicionado',
  'Estacionamiento',
  'Cocina equipada',
  'Piscina',
  'Vista al mar',
  'Vista a la montaña',
  'Agua caliente',
  'Planta eléctrica',
  'Tanque de agua',
  'Lavadora',
  'Acepta mascotas',
];

const FIRST_NAMES = [
  'Alejandro', 'Andrés', 'Beatriz', 'Camila', 'Carlos', 'Carolina', 'Daniel', 'Daniela',
  'Diego', 'Elena', 'Fabiana', 'Fernando', 'Gabriel', 'Gabriela', 'Isabel', 'Javier',
  'José', 'Laura', 'Lucía', 'Luis', 'María', 'Mateo', 'Natalia', 'Nicolás',
  'Patricia', 'Pedro', 'Rafael', 'Ricardo', 'Sofía', 'Valentina',
] as const;

const LAST_NAMES = [
  'Alvarado', 'Benítez', 'Briceño', 'Castillo', 'Contreras', 'Díaz', 'Escalona', 'Fernández',
  'García', 'González', 'Gutiérrez', 'Hernández', 'Herrera', 'Jiménez', 'López', 'Martínez',
  'Mendoza', 'Morales', 'Navarro', 'Ortega', 'Paredes', 'Pérez', 'Quintero', 'Ramírez',
  'Rivas', 'Rodríguez', 'Rojas', 'Salazar', 'Sánchez', 'Torres',
] as const;

const PROPERTY_TYPES = [
  'Apartamento', 'Casa', 'Posada', 'Cabaña', 'Estudio', 'Penthouse', 'Villa', 'Loft',
] as const;

const ADJECTIVES = [
  'luminoso', 'acogedor', 'céntrico', 'moderno', 'tranquilo', 'espacioso', 'familiar', 'renovado',
] as const;

const HIGHLIGHTS = [
  'ideal para descansar', 'cerca de restaurantes y comercios', 'con excelente iluminación natural',
  'equipado para estadías cortas o largas', 'en zona residencial segura', 'con fácil acceso vial',
] as const;

export interface SeedHost {
  readonly nombre: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly rol: 'anfitrion';
}

export interface SeedListing {
  readonly hostId: number;
  readonly titulo: string;
  readonly descripcion: string;
  readonly ciudad: string;
  readonly latitud: number;
  readonly longitud: number;
  readonly precioNoche: number;
  readonly capacidadHuespedes: number;
}

export interface SeedListingAmenity {
  readonly listingId: number;
  readonly amenityId: number;
}

export interface SeedDataset {
  readonly hosts: readonly SeedHost[];
  readonly amenities: readonly string[];
  readonly listings: readonly SeedListing[];
  readonly listingAmenities: readonly SeedListingAmenity[];
}

/** PRNG determinista Mulberry32: devuelve valores en [0, 1). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Genera todo el conjunto de datos semilla de forma determinista. */
export function generateSeedData(seed: number = SEED_VALUE): SeedDataset {
  const rng = createRng(seed);

  const hosts: SeedHost[] = [];
  for (let i = 1; i <= TOTAL_HOSTS; i++) {
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const padded = String(i).padStart(3, '0');
    hosts.push({
      nombre: `${first} ${last}`,
      email: `host-${padded}@quedate.local`,
      // Marcador no utilizable para autenticación real (no es un secreto).
      passwordHash: 'seed-placeholder-hash-not-for-login',
      rol: 'anfitrion',
    });
  }

  const listings: SeedListing[] = [];
  const listingAmenities: SeedListingAmenity[] = [];

  for (let i = 1; i <= TOTAL_LISTINGS; i++) {
    // Reparto equilibrado entre las 6 ciudades del PRD.
    const city = CITIES[(i - 1) % CITIES.length]!;
    const zone = pick(rng, city.zones);
    const propertyType = pick(rng, PROPERTY_TYPES);
    const adjective = pick(rng, ADJECTIVES);
    const highlight = pick(rng, HIGHLIGHTS);

    const hostId = randomInt(rng, 1, TOTAL_HOSTS);
    const latitud = roundCoord(city.baseLat + (rng() * 2 - 1) * city.latSpread);
    const longitud = roundCoord(city.baseLng + (rng() * 2 - 1) * city.lngSpread);
    const precioNoche = randomInt(rng, city.minPrice, city.maxPrice);
    const capacidadHuespedes = randomInt(rng, 1, 10);

    listings.push({
      hostId,
      titulo: `${propertyType} ${adjective} en ${zone}, ${city.name} #${i}`,
      descripcion: `${propertyType} ${adjective} ubicado en ${zone} (${city.name}), ${highlight}. Capacidad para ${capacidadHuespedes} huéspedes.`,
      ciudad: city.name,
      latitud,
      longitud,
      precioNoche,
      capacidadHuespedes,
    });

    // Asocia entre 2 y 6 amenidades distintas al alojamiento usando muestreo parcial Fisher-Yates.
    const amenityCount = randomInt(rng, 2, 6);
    const indices = Array.from({ length: AMENITIES.length }, (_, idx) => idx + 1);
    for (let k = 0; k < amenityCount; k++) {
      const swapIdx = randomInt(rng, k, indices.length - 1);
      const chosen = indices[swapIdx]!;
      indices[swapIdx] = indices[k]!;
      indices[k] = chosen;
      listingAmenities.push({ listingId: i, amenityId: chosen });
    }
  }

  return {
    hosts,
    amenities: AMENITIES,
    listings,
    listingAmenities,
  };
}

/** Construye un INSERT multi-fila parametrizado ($1, $2, ...) sin concatenar valores. */
export function buildBatchInsertQuery(
  table: string,
  columns: readonly string[],
  rows: readonly (readonly unknown[])[],
): { text: string; values: unknown[] } {
  const values: unknown[] = [];
  const placeholders: string[] = [];

  for (const row of rows) {
    const rowParams: string[] = [];
    for (const value of row) {
      values.push(value);
      rowParams.push(`$${values.length}`);
    }
    placeholders.push(`(${rowParams.join(', ')})`);
  }

  return {
    text: `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders.join(', ')}`,
    values,
  };
}
