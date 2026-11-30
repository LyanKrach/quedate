// Modelo de la funcionalidad "listings" (alojamientos): tipos compartidos y validación Zod.
// Se deriva de la tabla `listings` (db/migrations/002_quedate_schema.sql, PRD §8.1).
import { z } from 'zod';

/** Datos necesarios para crear un alojamiento. Zod valida en tiempo de ejecución. */
export const CreateListingInput = z.object({
  hostId: z.number().int().positive('Host ID must be a positive integer'),
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(160, 'Title must be at most 160 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description must be at most 2000 characters')
    .nullable()
    .optional(),
  city: z
    .string()
    .trim()
    .min(1, 'City is required')
    .max(100, 'City must be at most 100 characters'),
  latitude: z.number().min(-90, 'Latitude must be >= -90').max(90, 'Latitude must be <= 90').nullable().optional(),
  longitude: z.number().min(-180, 'Longitude must be >= -180').max(180, 'Longitude must be <= 180').nullable().optional(),
  pricePerNight: z.number().positive('Price per night must be greater than 0'),
  guestCapacity: z.number().int().positive('Guest capacity must be at least 1'),
});

/** Tipo inferido del esquema de creación: una sola fuente de verdad. */
export type CreateListingInput = z.infer<typeof CreateListingInput>;

/** Datos permitidos para actualizar parcialmente un alojamiento existente. */
export const UpdateListingInput = CreateListingInput.omit({ hostId: true }).partial();

export type UpdateListingInput = z.infer<typeof UpdateListingInput>;

/** Parámetros de paginación para listar alojamientos. */
export const ListingListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type ListingListQuery = z.infer<typeof ListingListQuery>;

/** Representación de un alojamiento que devuelve la API y consume el frontend. */
export type Listing = {
  id: number;
  hostId: number;
  title: string;
  description: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
  pricePerNight: number;
  guestCapacity: number;
  createdAt: string;
};
