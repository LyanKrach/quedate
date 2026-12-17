// Pruebas pendientes de tus estructuras de datos (épica E3).
// Cuando implementes cada una, reemplaza `it.todo` por pruebas reales.
// Criterio de H8.1: al menos 20 pruebas unitarias en verde al final del semestre.
import { describe, expect, it } from 'vitest';
import { HashTable } from '../../src/shared/structures/hash-table.ts';

describe('DoublyLinkedList (H3.1)', () => {
  it.todo('append y prepend agregan al final y al inicio');
  it.todo('removeAt elimina por posición y reconecta los vecinos');
  it.todo('toArray recorre de inicio a fin');
});

describe('Queue (H3.3)', () => {
  it.todo('dequeue devuelve en el mismo orden en que entraron (FIFO)');
  it.todo('dequeue es O(1) con 100.000 elementos');
});

describe('HashTable (H3.4)', () => {
  it('empieza vacía y reporta correctamente claves ausentes', () => {
    const table = new HashTable<number>();
    expect(table.get('missing')).toBeUndefined();
    expect(table.has('missing')).toBe(false);
    expect(table.delete('missing')).toBe(false);
    expect(table.size).toBe(0);
  });

  it('guarda y recupera valores por clave', () => {
    const table = new HashTable<string>();
    table.set('listing-1', 'Apartamento');
    expect(table.get('listing-1')).toBe('Apartamento');
    expect(table.has('listing-1')).toBe(true);
    expect(table.size).toBe(1);
  });

  it('actualiza claves repetidas sin incrementar size', () => {
    const table = new HashTable<number>();
    table.set('listing-1', 80);
    table.set('listing-1', 120);
    expect(table.get('listing-1')).toBe(120);
    expect(table.size).toBe(1);
  });

  it('elimina solo la clave indicada', () => {
    const table = new HashTable<string>();
    table.set('first', 'uno');
    table.set('second', 'dos');

    expect(table.delete('first')).toBe(true);
    expect(table.has('first')).toBe(false);
    expect(table.get('second')).toBe('dos');
    expect(table.size).toBe(1);
  });

  it('resuelve colisiones por encadenamiento', () => {
    const table = new HashTable<number>();
    table.set('a', 1);
    table.set('q', 2);

    expect(table.get('a')).toBe(1);
    expect(table.get('q')).toBe(2);
    expect(table.size).toBe(2);
  });

  it('rehash conserva los valores al superar el factor de carga', () => {
    const table = new HashTable<number>();
    for (let value = 0; value < 13; value++) {
      table.set(`key-${value}`, value);
    }

    for (let value = 0; value < 13; value++) {
      expect(table.get(`key-${value}`)).toBe(value);
    }
    expect(table.size).toBe(13);
  });

  it('inserta y encuentra 10.000 claves', () => {
    const table = new HashTable<number>();
    for (let value = 0; value < 10_000; value++) {
      table.set(`listing-${value}`, value);
    }

    for (let value = 0; value < 10_000; value++) {
      expect(table.get(`listing-${value}`)).toBe(value);
    }
    expect(table.size).toBe(10_000);
  });
});
