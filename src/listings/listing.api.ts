// Llamadas del frontend a la API de alojamientos. Comparte los tipos con el servidor (listing.model.ts).
import { request } from '../shared/http-client.ts';
import type { Listing } from './listing.model.ts';

export const listingApi = {
  list: (limit = 50, offset = 0) => request<Listing[]>(`/listings?limit=${limit}&offset=${offset}`),
  getById: (id: number) => request<Listing>(`/listings/${id}`),
};
