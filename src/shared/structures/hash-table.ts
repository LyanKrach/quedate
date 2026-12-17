type HashEntry<V> = {
  key: string;
  value: V;
};

export class HashTable<V> {
  #buckets: Array<Array<HashEntry<V>>> = Array.from({ length: 16 }, () => []);
  #size = 0;

  set(key: string, value: V): void {
    const bucket = this.#buckets[this.#bucketIndex(key)]!;
    const existing = bucket.find((entry) => entry.key === key);
    if (existing) {
      existing.value = value;
      return;
    }

    bucket.push({ key, value });
    this.#size++;
    if (this.#size / this.#buckets.length > 0.75) {
      this.#resize();
    }
  }

  get(key: string): V | undefined {
    const entry = this.#buckets[this.#bucketIndex(key)]!.find((item) => item.key === key);
    return entry?.value;
  }

  has(key: string): boolean {
    return this.#buckets[this.#bucketIndex(key)]!.some((entry) => entry.key === key);
  }

  delete(key: string): boolean {
    const bucket = this.#buckets[this.#bucketIndex(key)]!;
    const index = bucket.findIndex((entry) => entry.key === key);
    if (index === -1) return false;
    bucket.splice(index, 1);
    this.#size--;
    return true;
  }

  get size(): number {
    return this.#size;
  }

  #bucketIndex(key: string): number {
    let hash = 0;
    for (let index = 0; index < key.length; index++) {
      hash = (hash * 31 + key.charCodeAt(index)) % this.#buckets.length;
    }
    return hash;
  }

  #resize(): void {
    const entries = this.#buckets.flat();
    this.#buckets = Array.from({ length: this.#buckets.length * 2 }, () => []);
    for (const entry of entries) {
      this.#buckets[this.#bucketIndex(entry.key)]!.push(entry);
    }
  }
}
