// Pruebas pendientes de tus estructuras de datos (épica E3).
// Cuando implementes cada una, reemplaza `it.todo` por pruebas reales.
// Criterio de H8.1: al menos 20 pruebas unitarias en verde al final del semestre.
import { describe, expect, it } from 'vitest';
import { DoublyLinkedList } from '../../src/shared/structures/linked-list.ts';

describe('DoublyLinkedList (H3.1)', () => {
  it('empieza vacía y agrega al inicio y al final', () => {
    const list = new DoublyLinkedList<string>();
    expect(list.size).toBe(0);
    expect(list.first).toBeUndefined();
    expect(list.last).toBeUndefined();
    expect(list.toArray()).toEqual([]);
    expect(list.toReverseArray()).toEqual([]);

    list.append('b');
    list.prepend('a');
    list.append('c');

    expect(list.size).toBe(3);
    expect(list.first).toBe('a');
    expect(list.last).toBe('c');
    expect(list.toArray()).toEqual(['a', 'b', 'c']);
    expect(list.toReverseArray()).toEqual(['c', 'b', 'a']);
  });

  it('elimina por valor de la cabeza, del medio y de la cola', () => {
    const list = new DoublyLinkedList<number>();
    [1, 2, 3, 4].forEach((value) => list.append(value));

    expect(list.remove(1)).toBe(true);
    expect(list.first).toBe(2);
    expect(list.toArray()).toEqual([2, 3, 4]);
    expect(list.toReverseArray()).toEqual([4, 3, 2]);

    expect(list.remove(3)).toBe(true);
    expect(list.toArray()).toEqual([2, 4]);
    expect(list.toReverseArray()).toEqual([4, 2]);

    expect(list.remove(4)).toBe(true);
    expect(list.first).toBe(2);
    expect(list.last).toBe(2);
    expect(list.toArray()).toEqual([2]);
    expect(list.toReverseArray()).toEqual([2]);
    expect(list.size).toBe(1);
  });

  it('elimina el único elemento y no cambia si el valor no existe', () => {
    const list = new DoublyLinkedList<number>();
    expect(list.remove(1)).toBe(false);
    expect(list.size).toBe(0);

    list.append(1);
    expect(list.remove(2)).toBe(false);
    expect(list.size).toBe(1);
    expect(list.remove(1)).toBe(true);
    expect(list.size).toBe(0);
    expect(list.toArray()).toEqual([]);
    expect(list.toReverseArray()).toEqual([]);
  });

  it('busca sin modificar la lista', () => {
    const list = new DoublyLinkedList<string>();
    list.append('uno');
    list.append('dos');

    expect(list.find('dos')).toBe('dos');
    expect(list.find('tres')).toBeUndefined();
    expect(list.toArray()).toEqual(['uno', 'dos']);
    expect(list.toReverseArray()).toEqual(['dos', 'uno']);
    expect(list.size).toBe(2);
  });

  it('removeAt elimina por posición y reconecta los vecinos', () => {
    const list = new DoublyLinkedList<number>();
    [1, 2, 3].forEach((value) => list.append(value));

    expect(list.removeAt(1)).toBe(2);
    expect(list.toArray()).toEqual([1, 3]);
    expect(list.toReverseArray()).toEqual([3, 1]);
    expect(list.removeAt(-1)).toBeUndefined();
    expect(list.removeAt(2)).toBeUndefined();
    expect(list.size).toBe(2);
  });
});

describe('Queue (H3.3)', () => {
  it.todo('dequeue devuelve en el mismo orden en que entraron (FIFO)');
  it.todo('dequeue es O(1) con 100.000 elementos');
});

describe('HashTable (H3.4)', () => {
  it.todo('set y get guardan y recuperan por clave');
  it.todo('resuelve colisiones sin perder datos');
  it.todo('crece (rehash) al superar el factor de carga');
  it.todo('busca en tiempo constante promedio con 10.000 claves');
});
