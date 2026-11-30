// Datos de prueba reproducibles para Quedate (historia H10.3). Ejecuta: npm run seed
//
// Mecanismo de idempotencia elegido:
//   Se ejecuta `TRUNCATE listing_amenities, amenities, listings, users RESTART IDENTITY CASCADE`
//   dentro de una transacción antes de insertar. Esto garantiza que:
//   1. Correr `npm run seed` dos veces seguidas deja exactamente los mismos datos sin duplicados
//      ni errores de UNIQUE/PK.
//   2. Los IDs `GENERATED ALWAYS AS IDENTITY` se reinician a 1..N en cada ejecución, manteniendo
//      las referencias deterministas (`host_id`, `listing_id`, `amenity_id`).
//   Nota: `CASCADE` limpia también tablas dependientes (`bookings`, `reviews`, `favorites`) si
//   tuvieran filas de prueba previas.
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { buildBatchInsertQuery, generateSeedData } from './seed-data.ts';

const LISTINGS_BATCH_SIZE = 1000;
const LISTING_AMENITIES_BATCH_SIZE = 5000;

async function insertInBatches(
  client: pg.Client,
  table: string,
  columns: readonly string[],
  rows: readonly (readonly unknown[])[],
  batchSize: number,
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const chunk = rows.slice(offset, offset + batchSize);
    const query = buildBatchInsertQuery(table, columns, chunk);
    await client.query(query.text, query.values);
  }
}

export async function seed(databaseUrl: string): Promise<{
  hosts: number;
  amenities: number;
  listings: number;
  listingAmenities: number;
}> {
  const data = generateSeedData();
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE listing_amenities, amenities, listings, users RESTART IDENTITY CASCADE');

    await insertInBatches(
      client,
      'users',
      ['nombre', 'email', 'password_hash', 'rol'],
      data.hosts.map((h) => [h.nombre, h.email, h.passwordHash, h.rol]),
      TOTAL_HOSTS_BATCH,
    );

    await insertInBatches(
      client,
      'amenities',
      ['nombre'],
      data.amenities.map((nombre) => [nombre]),
      data.amenities.length,
    );

    await insertInBatches(
      client,
      'listings',
      [
        'host_id',
        'titulo',
        'descripcion',
        'ciudad',
        'latitud',
        'longitud',
        'precio_noche',
        'capacidad_huespedes',
      ],
      data.listings.map((l) => [
        l.hostId,
        l.titulo,
        l.descripcion,
        l.ciudad,
        l.latitud,
        l.longitud,
        l.precioNoche,
        l.capacidadHuespedes,
      ]),
      LISTINGS_BATCH_SIZE,
    );

    await insertInBatches(
      client,
      'listing_amenities',
      ['listing_id', 'amenity_id'],
      data.listingAmenities.map((la) => [la.listingId, la.amenityId]),
      LISTING_AMENITIES_BATCH_SIZE,
    );

    await client.query('COMMIT');
    return {
      hosts: data.hosts.length,
      amenities: data.amenities.length,
      listings: data.listings.length,
      listingAmenities: data.listingAmenities.length,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw new Error(`No se pudieron cargar los datos semilla: ${(error as Error).message}`, {
      cause: error,
    });
  } finally {
    await client.end();
  }
}

const TOTAL_HOSTS_BATCH = 500;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Falta DATABASE_URL. Copia .env.example a .env.');
    process.exit(1);
  }
  try {
    const counts = await seed(url);
    console.log(
      `Listo: ${counts.hosts} anfitriones, ${counts.amenities} amenidades, ` +
        `${counts.listings.toLocaleString('es-VE')} alojamientos y ` +
        `${counts.listingAmenities.toLocaleString('es-VE')} asociaciones insertadas.`,
    );
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
