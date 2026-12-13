type ListNode<T> = {
  value: T;
  previous: ListNode<T> | null;
  next: ListNode<T> | null;
};

export class DoublyLinkedList<T> {
  private head: ListNode<T> | null = null;
  private tail: ListNode<T> | null = null;
  private count = 0;

  append(value: T): void {
    const node: ListNode<T> = { value, previous: this.tail, next: null };
    if (this.tail) {
      this.tail.next = node;
    } else {
      this.head = node;
    }
    this.tail = node;
    this.count++;
  }

  prepend(value: T): void {
    const node: ListNode<T> = { value, previous: null, next: this.head };
    if (this.head) {
      this.head.previous = node;
    } else {
      this.tail = node;
    }
    this.head = node;
    this.count++;
  }

  remove(value: T): boolean {
    let node = this.head;
    while (node && node.value !== value) {
      node = node.next;
    }
    return node ? this.unlink(node) : false;
  }

  removeAt(index: number): T | undefined {
    if (!Number.isInteger(index) || index < 0 || index >= this.count) {
      return undefined;
    }

    let node: ListNode<T> | null;
    if (index < this.count / 2) {
      node = this.head;
      for (let position = 0; position < index; position++) {
        node = node!.next;
      }
    } else {
      node = this.tail;
      for (let position = this.count - 1; position > index; position--) {
        node = node!.previous;
      }
    }

    if (!node) {
      return undefined;
    }

    const value = node.value;
    this.unlink(node);
    return value;
  }

  find(value: T): T | undefined {
    let node = this.head;
    while (node) {
      if (node.value === value) {
        return node.value;
      }
      node = node.next;
    }
    return undefined;
  }

  get size(): number {
    return this.count;
  }

  get first(): T | undefined {
    return this.head?.value;
  }

  get last(): T | undefined {
    return this.tail?.value;
  }

  toArray(): T[] {
    const values: T[] = [];
    let node = this.head;
    while (node) {
      values.push(node.value);
      node = node.next;
    }
    return values;
  }

  toReverseArray(): T[] {
    const values: T[] = [];
    let node = this.tail;
    while (node) {
      values.push(node.value);
      node = node.previous;
    }
    return values;
  }

  private unlink(node: ListNode<T>): boolean {
    if (node.previous) {
      node.previous.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.previous = node.previous;
    } else {
      this.tail = node.previous;
    }

    node.previous = null;
    node.next = null;
    this.count--;
    return true;
  }
}
