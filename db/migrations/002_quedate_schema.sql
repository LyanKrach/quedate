-- Migración 002 · Esquema completo de Quedate (PRD §8, §8.1 y §9).
--
-- Crea las 7 tablas del dominio:
--   users, listings, bookings, reviews, favorites, amenities, listing_amenities.
-- La tabla de ejemplo `tasks` (migración 001) se conserva mientras la plantilla la use.

-- Extensión necesaria para el constraint EXCLUDE USING gist (no-solape de reservas).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Usuarios (huéspedes, anfitriones y administradores)
CREATE TABLE users (
  id            integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre        text        NOT NULL,
  email         text        NOT NULL UNIQUE,
  password_hash text        NOT NULL,
  rol           text        NOT NULL DEFAULT 'huesped'
                            CHECK (rol IN ('huesped', 'anfitrion', 'admin')),
  creado_en     timestamptz NOT NULL DEFAULT now()
);

-- 2. Alojamientos publicados por anfitriones
--    Si se elimina el anfitrión, sus alojamientos no tienen sentido sin padre (CASCADE).
CREATE TABLE listings (
  id                  integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  host_id             integer     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  titulo              text        NOT NULL,
  descripcion         text,
  ciudad              text        NOT NULL,
  latitud             numeric,
  longitud            numeric,
  precio_noche        numeric     NOT NULL CHECK (precio_noche > 0),
  capacidad_huespedes integer     NOT NULL CHECK (capacidad_huespedes > 0),
  creado_en           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_listings_host_id ON listings (host_id);

-- 3. Reservas de alojamientos
--    Intervalo semiabierto [fecha_entrada, fecha_salida): la noche de salida no se duerme.
--    Se usa ON DELETE RESTRICT para no borrar alojamientos ni usuarios con historial de reservas.
--    El constraint EXCLUDE USING gist garantiza en base de datos la regla del PRD §9:
--    no pueden existir dos reservas 'confirmada' con fechas solapadas para el mismo listing.
CREATE TABLE bookings (
  id            integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id    integer     NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
  guest_id      integer     NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  fecha_entrada date        NOT NULL,
  fecha_salida  date        NOT NULL,
  huespedes     integer     NOT NULL CHECK (huespedes > 0),
  total         numeric     NOT NULL CHECK (total >= 0),
  estado        text        NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente', 'confirmada', 'cancelada')),
  creado_en     timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT bookings_dates_valid CHECK (fecha_salida > fecha_entrada),
  CONSTRAINT bookings_no_overlapping_confirmed EXCLUDE USING gist (
    listing_id WITH =,
    daterange(fecha_entrada, fecha_salida, '[)') WITH &&
  ) WHERE (estado = 'confirmada')
);

CREATE INDEX idx_bookings_listing_dates ON bookings (listing_id, fecha_entrada, fecha_salida);
CREATE INDEX idx_bookings_guest_id ON bookings (guest_id);

-- 4. Reseñas de huéspedes sobre alojamientos (una reseña por huésped y alojamiento)
CREATE TABLE reviews (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id integer     NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  guest_id   integer     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puntuacion integer     NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
  comentario text,
  creado_en  timestamptz NOT NULL DEFAULT now(),

  UNIQUE (listing_id, guest_id)
);

CREATE INDEX idx_reviews_guest_id ON reviews (guest_id);

-- 5. Favoritos (relación N:N entre usuarios y alojamientos)
CREATE TABLE favorites (
  guest_id   integer     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id integer     NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  creado_en  timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (guest_id, listing_id)
);

CREATE INDEX idx_favorites_listing_id ON favorites (listing_id);

-- 6. Catálogo de servicios/amenidades
CREATE TABLE amenities (
  id     integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text    NOT NULL UNIQUE
);

-- 7. Servicios por alojamiento (relación N:N entre alojamientos y amenidades)
CREATE TABLE listing_amenities (
  listing_id integer NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  amenity_id integer NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,

  PRIMARY KEY (listing_id, amenity_id)
);

CREATE INDEX idx_listing_amenities_amenity_id ON listing_amenities (amenity_id);
