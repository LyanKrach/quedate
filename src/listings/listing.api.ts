// Llamadas del frontend a la API de alojamientos. Comparte los tipos con el servidor (listing.model.ts).
import { request } from '../shared/http-client.ts';
import type { CreateListingInput, Listing, UpdateListingInput } from './listing.model.ts';

export const listingApi = {
  list: (limit = 50, offset = 0) => request<Listing[]>(`/listings?limit=${limit}&offset=${offset}`),
  getById: (id: number) => request<Listing>(`/listings/${id}`),
  create: (input: CreateListingInput) =>
    request<Listing>('/listings', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: UpdateListingInput) =>
    request<Listing>(`/listings/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  remove: (id: number) => request<void>(`/listings/${id}`, { method: 'DELETE' }),
};
