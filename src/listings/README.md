# Listings API (`/api/listings`)

REST API for the `listings` feature (vacation rental properties in Quedate).

## Endpoints

| Method | Path | Description | Success | Error codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/listings` | List listings ordered by newest first (`creado_en DESC, id DESC`) | `200 OK` | `400` |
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

- `400 Bad Request`: Zod validation error (`{ error: "Datos no válidos", issues: [...] }`) or invalid numeric/check constraint.
- `404 Not Found`: `{ error: "Listing not found" }`.
- `409 Conflict`: `{ error: "Listing cannot be deleted while it has bookings" }`.
- `422 Unprocessable Entity`: `{ error: "Referenced host does not exist" }` when `hostId` does not exist in `users`.
