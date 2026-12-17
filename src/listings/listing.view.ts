// Pantalla mínima de la funcionalidad "listings": TypeScript + DOM, sin framework.
// src/app/web/main.ts la arranca con startListingView().
import { listingApi } from './listing.api.ts';
import type { Listing } from './listing.model.ts';
import { Stack } from '../shared/structures/stack.ts';

type FavoriteAction = {
  listingId: number;
  previous: boolean;
  next: boolean;
};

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
  const favorites = new Set<number>();
  const undoStack = new Stack<FavoriteAction>();
  const redoStack = new Stack<FavoriteAction>();

  function setFavorite(listingId: number, isFavorite: boolean): void {
    if (isFavorite) {
      favorites.add(listingId);
    } else {
      favorites.delete(listingId);
    }
  }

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

        const favoriteButton = document.createElement('button');
        favoriteButton.type = 'button';
        favoriteButton.className = 'favorite-toggle';
        const isFavorite = favorites.has(listing.id);
        favoriteButton.setAttribute('aria-pressed', String(isFavorite));
        favoriteButton.textContent = isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos';
        favoriteButton.addEventListener('click', () => {
          const previous = favorites.has(listing.id);
          const action: FavoriteAction = { listingId: listing.id, previous, next: !previous };
          setFavorite(listing.id, action.next);
          undoStack.push(action);
          redoStack.clear();
          render();
        });

        item.append(title, meta, favoriteButton);
        return item;
      }),
    );
    count.textContent = `(${listings.length})`;
    emptyState.hidden = listings.length > 0;
  }

  function undoFavorite(): void {
    const action = undoStack.pop();
    if (!action) return;
    setFavorite(action.listingId, action.previous);
    redoStack.push(action);
    render();
  }

  function redoFavorite(): void {
    const action = redoStack.pop();
    if (!action) return;
    setFavorite(action.listingId, action.next);
    undoStack.push(action);
    render();
  }

  window.addEventListener('keydown', (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input, textarea, select'))) {
      return;
    }

    event.preventDefault();
    if (key === 'z') {
      undoFavorite();
    } else {
      redoFavorite();
    }
  });

  async function load(): Promise<void> {
    errorBox.textContent = '';
    listings = await listingApi.list();
    render();
  }

  load().catch(() => {
    errorBox.textContent = 'No se pudo conectar con la API. ¿Está corriendo `npm run dev`?';
  });
}
