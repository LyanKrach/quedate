import { describe, expect, it } from 'vitest';
import {
  AMENITIES,
  CITIES,
  TOTAL_HOSTS,
  TOTAL_LISTINGS,
  buildBatchInsertQuery,
  generateSeedData,
} from '../../db/seed-data.ts';

describe('Seed data generator (H10.3)', () => {
  it('es determinista y reproducible con la semilla por defecto', () => {
    const first = generateSeedData();
    const second = generateSeedData();

    expect(first).toEqual(second);
  });

  it('genera exactamente 10.000 alojamientos y los anfitriones/amenidades de apoyo', () => {
    const data = generateSeedData();

    expect(data.hosts).toHaveLength(TOTAL_HOSTS);
    expect(data.amenities).toHaveLength(AMENITIES.length);
    expect(data.listings).toHaveLength(TOTAL_LISTINGS);
    expect(data.listingAmenities.length).toBeGreaterThanOrEqual(TOTAL_LISTINGS * 2);
  });

  it('respeta las restricciones CHECK y FK del esquema 002_quedate_schema.sql', () => {
    const data = generateSeedData();

    const emails = new Set<string>();
    for (const host of data.hosts) {
      expect(host.rol).toBe('anfitrion');
      expect(host.nombre.trim().length).toBeGreaterThan(0);
      expect(emails.has(host.email)).toBe(false);
      emails.add(host.email);
    }

    const citiesSeen = new Set<string>();
    for (const listing of data.listings) {
      expect(listing.hostId).toBeGreaterThanOrEqual(1);
      expect(listing.hostId).toBeLessThanOrEqual(TOTAL_HOSTS);
      expect(listing.titulo.trim().length).toBeGreaterThan(0);
      expect(listing.ciudad.trim().length).toBeGreaterThan(0);
      expect(listing.precioNoche).toBeGreaterThan(0);
      expect(listing.capacidadHuespedes).toBeGreaterThan(0);
      expect(Number.isInteger(listing.capacidadHuespedes)).toBe(true);
      citiesSeen.add(listing.ciudad);
    }

    for (const city of CITIES) {
      expect(citiesSeen.has(city.name)).toBe(true);
    }

    const pairs = new Set<string>();
    for (const la of data.listingAmenities) {
      expect(la.listingId).toBeGreaterThanOrEqual(1);
      expect(la.listingId).toBeLessThanOrEqual(TOTAL_LISTINGS);
      expect(la.amenityId).toBeGreaterThanOrEqual(1);
      expect(la.amenityId).toBeLessThanOrEqual(AMENITIES.length);
      const key = `${la.listingId}:${la.amenityId}`;
      expect(pairs.has(key)).toBe(false);
      pairs.add(key);
    }
  });

  it('construye consultas INSERT multi-fila parametrizadas sin concatenar valores', () => {
    const query = buildBatchInsertQuery(
      'amenities',
      ['nombre'],
      [['WiFi'], ['Piscina']],
    );

    expect(query.text).toBe('INSERT INTO amenities (nombre) VALUES ($1), ($2)');
    expect(query.values).toEqual(['WiFi', 'Piscina']);
  });
});
