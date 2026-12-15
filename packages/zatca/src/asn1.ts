/**
 * Just enough DER to write a certificate signing request and read ZATCA's certificate, with no
 * dependency for a few dozen lines.
 */

export interface Asn1Node {
  tag: number;
  /** The whole element, header included. */
  raw: Buffer;
  /** The value bytes. */
  value: Buffer;
  /** Parsed children, for constructed tags. */
  children: Asn1Node[];
}

function length(n: number): Buffer {
  if (n < 0x80) return Buffer.from([n]);
  const bytes: number[] = [];
  for (let rest = n; rest > 0; rest >>= 8) bytes.unshift(rest & 0xff);
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

export function tlv(tag: number, value: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), length(value.length), value]);
}

export const sequence = (...items: Buffer[]) => tlv(0x30, Buffer.concat(items));
export const set = (...items: Buffer[]) => tlv(0x31, Buffer.concat(items));
export const utf8 = (text: string) => tlv(0x0c, Buffer.from(text, 'utf8'));
export const printable = (text: string) => tlv(0x13, Buffer.from(text, 'ascii'));
export const octets = (value: Buffer) => tlv(0x04, value);
/** Context-specific, constructed: `[n]`. */
export const context = (n: number, ...items: Buffer[]) => tlv(0xa0 | n, Buffer.concat(items));
/** A BIT STRING with no unused bits. */
export const bits = (value: Buffer) => tlv(0x03, Buffer.concat([Buffer.from([0]), value]));

export function oid(dotted: string): Buffer {
  const parts = dotted.split('.').map(Number);
  const bytes: number[] = [parts[0]! * 40 + parts[1]!];
  for (const part of parts.slice(2)) {
    const chunk: number[] = [part & 0x7f];
    for (let rest = part >> 7; rest > 0; rest >>= 7) chunk.unshift((rest & 0x7f) | 0x80);
    bytes.push(...chunk);
  }
  return tlv(0x06, Buffer.from(bytes));
}

export function oidText(value: Buffer): string {
  const parts = [Math.floor(value[0]! / 40), value[0]! % 40];
  let current = 0;
  for (const byte of value.subarray(1)) {
    current = (current << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      parts.push(current);
      current = 0;
    }
  }
  return parts.join('.');
}

export function parse(input: Buffer, offset = 0): Asn1Node {
  const tag = input[offset]!;
  let cursor = offset + 1;
  let size = input[cursor++]!;
  if (size & 0x80) {
    const count = size & 0x7f;
    size = 0;
    for (let i = 0; i < count; i++) size = (size << 8) | input[cursor++]!;
  }
  const value = input.subarray(cursor, cursor + size);
  const node: Asn1Node = { tag, raw: input.subarray(offset, cursor + size), value, children: [] };
  if (tag & 0x20) {
    for (let at = 0; at < value.length;) {
      const child = parse(value, at);
      node.children.push(child);
      at += child.raw.length;
    }
  }
  return node;
}
