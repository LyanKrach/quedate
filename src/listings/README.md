# Listings API (`/api/listings`)

REST API for the `listings` feature (vacation rental properties in Quedate).

## Endpoints

| Method | Path | Description | Success | Error codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/listings` | List listings ordered by newest first (`creado_en DESC, id DESC`) | `200 OK` | `400` |
| `GET` | `/api/listings/export` | Export all listings as RFC 4180 CSV (streamed in batches) | `200 OK` | — |
| `POST` | `/api/listings/import` | Bulk import listings from CSV (`text/csv` or `{ csv }`) | `200 OK` | `400` |
| `POST` | `/api/listings/backup` | Write a JSON backup to `data/listings-backup.json` | `201 Created` | — |
| `GET` | `/api/listings/:id` | Get a single listing by ID | `200 OK` | `400`, `404` |
| `POST` | `/api/listings` | Create a new listing | `201 Created` | `400`, `422` |
| `PATCH` | `/api/listings/:id` | Partially update an existing listing | `200 OK` | `400`, `404` |
| `DELETE` | `/api/listings/:id` | Delete a listing by ID | `204 No Content` | `400`, `404`, `409` |

## Pagination (`GET /api/listings`)

Query parameters are validated with `ListingListQuery`:

- `limit`: integer between `1` and `100` (default: **`50`**) — avoids returning all 10,000 seeded rows at once.
- `offset`: integer `>= 0` (default: **`0`**).

## Request & Response Schemas

Defined in `listing.model.ts`:

- **Create (`POST /api/listings`)**: `CreateListingInput`
  - Required: `hostId` (positive int), `title` (1..160 chars), `city` (1..100 chars), `pricePerNight` (> 0), `guestCapacity` (positive int).
  - Optional/nullable: `description` (<= 2000 chars), `latitude` (-90..90), `longitude` (-180..180).
- **Update (`PATCH /api/listings/:id`)**: `UpdateListingInput` (`CreateListingInput` without `hostId`, all fields optional).

## Error Responses

- `400 Bad Request`: Zod validation error (`{ error: "Datos no válidos", issues: [...] }`), malformed CSV, or invalid numeric/check constraint.
- `404 Not Found`: `{ error: "Listing not found" }`.
- `409 Conflict`: `{ error: "Listing cannot be deleted while it has bookings" }`.
- `422 Unprocessable Entity`: `{ error: "Referenced host does not exist" }` when `hostId` does not exist in `users`.

---

## Operation Log & File Descriptors (H5.2)

Every successful write operation on listings (`create`, `update`, `delete`, `backup`) appends one JSON line to `data/operaciones.log` via `openOperationLog` (`src/shared/operation-log.ts`). Failed database writes are not logged.

### ¿Qué es un descriptor de archivo y por qué hay que cerrarlo?

- **¿Qué es un descriptor (`fd`)?** Es un número entero que el núcleo del sistema operativo asigna a cada archivo abierto en la tabla de descriptores del proceso (`0` = `stdin`, `1` = `stdout`, `2` = `stderr`, y a partir de `3` los archivos abiertos por la aplicación). En `src/shared/operation-log.ts`, `open(path, 'a')` abre `data/operaciones.log` una sola vez y registra `handle.fd`.
- **¿Por qué hay que cerrarlo?** Cada proceso tiene un límite máximo de descriptores abiertos (`ulimit -n`). Abrir archivos sin cerrarlos agota ese recurso (error `EMFILE`) y mantiene referencias abiertas en el sistema de archivos. Por eso `src/app/server.ts` llama a `operationLog.close()` al recibir `SIGINT` o `SIGTERM`, después de que `server.close(...)` termina de atender las peticiones en curso.
- **¿Qué pasa si el proceso muere sin cerrarlo?** Si el proceso termina abruptamente (por ejemplo con `SIGKILL` o un fallo fatal), el sistema operativo recupera y cierra automáticamente todos sus descriptores al destruir el proceso; sin embargo, cualquier escritura que aún estuviera en buffers en memoria o a mitad de camino puede perderse o dejar una línea JSON truncada en el archivo.

### JSON Backup (`POST /api/listings/backup`)

Generates `data/listings-backup.json` (gitignored) by paginating `listings.listForExport` in batches of 500 rows (`src/listings/listing.backup.ts`), avoiding loading all 10,000 seeded rows into memory at once.

---

## CSV Export & Import (H5.3)

### Streaming / Pagination Approach

- **Export (`GET /api/listings/export`)**: queries `listings.listForExport(500, offset)` ordered by `id ASC` and writes each batch directly to the HTTP response (`res.write(...)`), so exporting 10,000+ rows stays bounded in memory. Fields containing commas, quotes, or newlines are escaped per **RFC 4180**.
- **Import (`POST /api/listings/import`)**: accepts `Content-Type: text/csv` (raw body, up to 5 MB) or `application/json` (`{ "csv": "..." }`). Each row is validated with `CreateListingInput`; invalid rows are skipped and reported with their exact 1-based line number and reason.

### CSV Column Order & Example

Columns (in order):

`id,hostId,title,description,city,latitude,longitude,pricePerNight,guestCapacity,createdAt`

(On import, `id` and `createdAt` are optional and ignored if present, allowing round-trip re-import of exported CSVs. Required columns for import: `hostId`, `title`, `city`, `pricePerNight`, `guestCapacity`.)

Example (2 data rows):

```csv
id,hostId,title,description,city,latitude,longitude,pricePerNight,guestCapacity,createdAt
1,1,"Posada ""El Sol"", Mérida","Vista a la sierra",Mérida,8.589,-71.156,95,3,2026-01-15T12:00:00.000Z
2,1,Estudio en Altamira,,Caracas,10.496,-66.853,75,2,2026-01-15T12:05:00.000Z
```
