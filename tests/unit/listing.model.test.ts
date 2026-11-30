import { describe, expect, it } from 'vitest';
import {
  CreateListingInput,
  ListingListQuery,
  UpdateListingInput,
} from '../../src/listings/listing.model.ts';

describe('listing.model', () => {
  const validPayload = {
    hostId: 1,
    title: '  Apartamento en Altamira  ',
    description: '  Vista al Ávila  ',
    city: '  Caracas  ',
    latitude: 10.496,
    longitude: -66.851,
    pricePerNight: 85,
    guestCapacity: 4,
  };

  describe('CreateListingInput', () => {
    it('acepta datos válidos y recorta espacios en textos', () => {
      const parsed = CreateListingInput.parse(validPayload);
      expect(parsed).toEqual({
        hostId: 1,
        title: 'Apartamento en Altamira',
        description: 'Vista al Ávila',
        city: 'Caracas',
        latitude: 10.496,
        longitude: -66.851,
        pricePerNight: 85,
        guestCapacity: 4,
      });
    });

    it('permite omitir o enviar null en campos opcionales', () => {
      const parsed = CreateListingInput.parse({
        hostId: 2,
        title: 'Posada en Mérida',
        city: 'Mérida',
        pricePerNight: 50,
        guestCapacity: 2,
        description: null,
      });
      expect(parsed.description).toBeNull();
      expect(parsed.latitude).toBeUndefined();
      expect(parsed.longitude).toBeUndefined();
    });

    it('rechaza título o ciudad vacíos', () => {
      expect(() => CreateListingInput.parse({ ...validPayload, title: '   ' })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, city: '' })).toThrow();
    });

    it('rechaza precio por noche <= 0 o capacidad <= 0', () => {
      expect(() => CreateListingInput.parse({ ...validPayload, pricePerNight: 0 })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, pricePerNight: -20 })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, guestCapacity: 0 })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, guestCapacity: 2.5 })).toThrow();
    });

    it('rechaza hostId inválido y coordenadas fuera de rango', () => {
      expect(() => CreateListingInput.parse({ ...validPayload, hostId: 0 })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, latitude: 95 })).toThrow();
      expect(() => CreateListingInput.parse({ ...validPayload, longitude: -181 })).toThrow();
    });
  });

  describe('UpdateListingInput', () => {
    it('acepta actualizaciones parciales válidas', () => {
      const parsed = UpdateListingInput.parse({ pricePerNight: 120 });
      expect(parsed).toEqual({ pricePerNight: 120 });
    });

    it('rechaza valores inválidos en actualización parcial', () => {
      expect(() => UpdateListingInput.parse({ pricePerNight: -5 })).toThrow();
    });
  });

  describe('ListingListQuery', () => {
    it('aplica valores por defecto y convierte cadenas numéricas', () => {
      expect(ListingListQuery.parse({})).toEqual({ limit: 50, offset: 0 });
      expect(ListingListQuery.parse({ limit: '20', offset: '40' })).toEqual({ limit: 20, offset: 40 });
    });

    it('rechaza límites fuera de rango', () => {
      expect(() => ListingListQuery.parse({ limit: 0 })).toThrow();
      expect(() => ListingListQuery.parse({ limit: 101 })).toThrow();
      expect(() => ListingListQuery.parse({ offset: -1 })).toThrow();
    });
  });
});
