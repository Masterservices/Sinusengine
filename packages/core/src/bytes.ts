/** Écriture et lecture binaires, petit-boutiste. Les champs de bits sont écrits bit de poids faible en premier. */

export class ByteWriter {
  #bytes: number[] = [];
  #bit = 0;
  readonly #view = new DataView(new ArrayBuffer(8));

  u8(value: number): void {
    this.#bit = 0;
    this.#bytes.push(value & 255);
  }

  /** Entier positif de taille variable : 7 bits par octet. */
  varuint(value: number): void {
    while (value > 127) {
      this.u8((value % 128) + 128);
      value = Math.floor(value / 128);
    }
    this.u8(value);
  }

  float(value: number, bits: 32 | 64): void {
    if (bits === 32) this.#view.setFloat32(0, value, true);
    else this.#view.setFloat64(0, value, true);
    for (let i = 0; i < bits / 8; i++) this.u8(this.#view.getUint8(i));
  }

  /** `count` bits (32 au plus), à la suite des précédents. */
  bits(value: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.#bit === 0) this.#bytes.push(0);
      if ((value >>> i) & 1) this.#bytes[this.#bytes.length - 1]! |= 1 << this.#bit;
      this.#bit = (this.#bit + 1) % 8;
    }
  }

  bytes(values: Uint8Array): void {
    for (const value of values) this.u8(value);
  }

  finish(): Uint8Array {
    return Uint8Array.from(this.#bytes);
  }
}

export class ByteReader {
  readonly #data: Uint8Array;
  readonly #view: DataView;
  #at = 0;
  #bit = 0;

  constructor(data: Uint8Array) {
    this.#data = data;
    this.#view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }

  get remaining(): number {
    return this.#data.length - this.#at;
  }

  #take(count: number): number {
    if (count > this.remaining) throw new RangeError("données Sinus tronquées");
    const at = this.#at;
    this.#at += count;
    return at;
  }

  u8(): number {
    this.#bit = 0;
    return this.#data[this.#take(1)]!;
  }

  varuint(): number {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      const byte = this.u8();
      value += (byte & 127) * scale;
      if (!Number.isSafeInteger(value)) throw new RangeError("entier Sinus trop grand");
      if (byte < 128) return value;
    }
  }

  /** Vue sur les `count` octets suivants, sans copie. */
  bytes(count: number): Uint8Array {
    this.#bit = 0;
    const at = this.#take(count);
    return this.#data.subarray(at, at + count);
  }

  float(bits: 32 | 64): number {
    this.#bit = 0;
    const at = this.#take(bits / 8);
    return bits === 32 ? this.#view.getFloat32(at, true) : this.#view.getFloat64(at, true);
  }

  bits(count: number): number {
    let value = 0;
    for (let i = 0; i < count; i++) {
      if (this.#bit === 0) this.#take(1);
      value += ((this.#data[this.#at - 1]! >> this.#bit) & 1) * 2 ** i;
      this.#bit = (this.#bit + 1) % 8;
    }
    return value;
  }
}
