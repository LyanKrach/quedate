// Repositorio: el ÚNICO lugar donde se escribe SQL para la entidad "listings".
// Toda consulta es parametrizada ($1, $2...) para prevenir inyección SQL.
import type { Pool } from '../shared/db.ts';
import type { CreateListingInput, Listing, UpdateListingInput } from './listing.model.ts';

type ListingRow = {
  id: number;
  host_id: number;
  titulo: string;
  descripcion: string | null;
  ciudad: string;
  latitud: string | null;
  longitud: string | null;
  precio_noche: string;
  capacidad_huespedes: number;
  creado_en: Date;
};

const COLUMNS =
  'id, host_id, titulo, descripcion, ciudad, latitud, longitud, precio_noche, capacidad_huespedes, creado_en';

function toListing(row: ListingRow): Listing {
  return {
    id: row.id,
    hostId: row.host_id,
    title: row.titulo,
    description: row.descripcion,
    city: row.ciudad,
    latitude: row.latitud !== null ? Number(row.latitud) : null,
    longitude: row.longitud !== null ? Number(row.longitud) : null,
    pricePerNight: Number(row.precio_noche),
    guestCapacity: row.capacidad_huespedes,
    createdAt: row.creado_en.toISOString(),
  };
}

export function createListingRepository(pool: Pool) {
  return {
    async list(limit = 50, offset = 0): Promise<Listing[]> {
      const { rows } = await pool.query<ListingRow>(
        `SELECT ${COLUMNS} FROM listings ORDER BY creado_en DESC, id DESC LIMIT $1 OFFSET $2`,
        [limit, offset],
      );
      return rows.map(toListing);
    },

    async listForExport(limit = 500, offset = 0): Promise<Listing[]> {
      const { rows } = await pool.query<ListingRow>(
        `SELECT ${COLUMNS} FROM listings ORDER BY id ASC LIMIT $1 OFFSET $2`,
        [limit, offset],
      );
      return rows.map(toListing);
    },

    async findById(id: number): Promise<Listing | null> {
      const { rows } = await pool.query<ListingRow>(`SELECT ${COLUMNS} FROM listings WHERE id = $1`, [id]);
      const row = rows[0];
      return row ? toListing(row) : null;
    },

    async create(input: CreateListingInput): Promise<Listing> {
      const { rows } = await pool.query<ListingRow>(
        `INSERT INTO listings (
           host_id, titulo, descripcion, ciudad, latitud, longitud, precio_noche, capacidad_huespedes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING ${COLUMNS}`,
        [
          input.hostId,
          input.title,
          input.description ?? null,
          input.city,
          input.latitude ?? null,
          input.longitude ?? null,
          input.pricePerNight,
          input.guestCapacity,
        ],
      );
      return toListing(rows[0]!);
    },

    async update(id: number, input: UpdateListingInput): Promise<Listing | null> {
      const { rows } = await pool.query<ListingRow>(
        `UPDATE listings
         SET titulo = COALESCE($2, titulo),
             descripcion = CASE WHEN $3::boolean THEN $4 ELSE descripcion END,
             ciudad = COALESCE($5, ciudad),
             latitud = CASE WHEN $6::boolean THEN $7 ELSE latitud END,
             longitud = CASE WHEN $8::boolean THEN $9 ELSE longitud END,
             precio_noche = COALESCE($10, precio_noche),
             capacidad_huespedes = COALESCE($11, capacidad_huespedes)
         WHERE id = $1
         RETURNING ${COLUMNS}`,
        [
          id,
          input.title ?? null,
          input.description !== undefined,
          input.description ?? null,
          input.city ?? null,
          input.latitude !== undefined,
          input.latitude ?? null,
          input.longitude !== undefined,
          input.longitude ?? null,
          input.pricePerNight ?? null,
          input.guestCapacity ?? null,
        ],
      );
      const row = rows[0];
      return row ? toListing(row) : null;
    },

    async remove(id: number): Promise<boolean> {
      const result = await pool.query('DELETE FROM listings WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}

export type ListingRepository = ReturnType<typeof createListingRepository>;
