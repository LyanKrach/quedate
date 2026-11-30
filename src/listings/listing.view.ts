// Pantalla mínima de la funcionalidad "listings": TypeScript + DOM, sin framework.
// src/app/web/main.ts la arranca con startListingView().
import { listingApi } from './listing.api.ts';
import type { Listing } from './listing.model.ts';

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} does not exist`);
  return element as T;
}

export function startListingView(): void {
  const list = byId<HTMLUListElement>('listing-list');
  const count = byId<HTMLSpanElement>('listing-count');
  const emptyState = byId<HTMLParagraphElement>('empty-state');
  const errorBox = byId<HTMLParagraphElement>('listing-error');

  let listings: Listing[] = [];

  function render(): void {
    list.replaceChildren(
      ...listings.map((listing) => {
        const item = document.createElement('li');
        item.className = 'listing-item';

        const title = document.createElement('strong');
        title.textContent = listing.title; // textContent, nunca innerHTML: evita XSS

        const meta = document.createElement('span');
        meta.className = 'muted';
        meta.textContent = ` · ${listing.city} · $${listing.pricePerNight}/noche · ${listing.guestCapacity} huéspedes`;

        item.append(title, meta);
        return item;
      }),
    );
    count.textContent = `(${listings.length})`;
    emptyState.hidden = listings.length > 0;
  }

  async function load(): Promise<void> {
    errorBox.textContent = '';
    listings = await listingApi.list();
    render();
  }

  load().catch(() => {
    errorBox.textContent = 'No se pudo conectar con la API. ¿Está corriendo `npm run dev`?';
  });
}
