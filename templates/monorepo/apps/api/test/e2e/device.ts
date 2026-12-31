import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';

const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest();
const b64 = (data: Buffer | string) => Buffer.from(data).toString('base64url');

/** As much of CBOR as a passkey is written in. */
type Cbor = number | string | Buffer | Map<number | string, Cbor>;
function cbor(value: Cbor): Buffer {
  const head = (major: number, n: number) =>
    n < 24
      ? Buffer.from([(major << 5) | n])
      : n < 256
        ? Buffer.from([(major << 5) | 24, n])
        : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
  if (typeof value === 'number') return value >= 0 ? head(0, value) : head(1, -1 - value);
  if (typeof value === 'string')
    return Buffer.concat([head(3, Buffer.byteLength(value)), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  return Buffer.concat([
    head(5, value.size),
    ...[...value].flatMap(([k, v]) => [cbor(k), cbor(v)]),
  ]);
}

interface Asked {
  challenge?: string;
}

/** A device with a fingerprint reader, in software: it makes a passkey and signs with it. */
export class Device {
  readonly credentialId = randomBytes(32);
  /** How many times it signed. */
  counter = 0;
  /** Whether it checked who is holding it. */
  checks = true;
  private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });

  constructor(
    /** The page it is on, as the browser says it. */
    private readonly origin = 'http://localhost:5173',
    private readonly site = 'localhost',
  ) {}

  make({ challenge }: Asked): Record<string, unknown> {
    const { x, y } = this.keys.publicKey.export({ format: 'jwk' });
    const key = cbor(
      new Map<number, Cbor>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(x!, 'base64url')],
        [-3, Buffer.from(y!, 'base64url')],
      ]),
    );
    const length = Buffer.from([0, this.credentialId.length]);
    const authData = this.authData(
      0x40,
      Buffer.concat([Buffer.alloc(16), length, this.credentialId, key]),
    );
    const attestation = new Map<string, Cbor>([
      ['fmt', 'none'],
      ['attStmt', new Map()],
      ['authData', authData],
    ]);
    return this.answer({
      clientDataJSON: b64(this.clientData('webauthn.create', challenge)),
      attestationObject: b64(cbor(attestation)),
      transports: ['internal'],
    });
  }

  sign({ challenge }: Asked, key: KeyObject = this.keys.privateKey): Record<string, unknown> {
    this.counter += 1;
    const authData = this.authData(0);
    const clientData = this.clientData('webauthn.get', challenge);
    return this.answer({
      ...{ clientDataJSON: b64(clientData), authenticatorData: b64(authData) },
      signature: b64(sign('sha256', Buffer.concat([authData, sha256(clientData)]), key)),
    });
  }

  private answer(response: object) {
    const id = b64(this.credentialId);
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response };
  }

  private clientData(type: string, challenge = '') {
    return JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false });
  }

  private authData(flags: number, rest = Buffer.alloc(0)) {
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(this.counter);
    // Someone is there; and it checked who.
    const seen = flags | 0x01 | (this.checks ? 0x04 : 0);
    return Buffer.concat([sha256(this.site), Buffer.from([seen]), counter, rest]);
  }
}
