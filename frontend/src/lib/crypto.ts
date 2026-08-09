export const utf8Encoder = new TextEncoder();
export const utf8Decoder = new TextDecoder();

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** Deterministic sha256 digest via WebCrypto (browser-safe replacement for node:crypto). */
export async function sha256(data: Uint8Array | string): Promise<Uint8Array> {
  const source = typeof data === 'string' ? utf8Encoder.encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', source as BufferSource);
  return new Uint8Array(digest);
}

/** Deterministic "pairwise" shared secret derived from the wallet coin public key hex. */
export const deriveSharedSecret = async (coinPublicKeyHex: string): Promise<Uint8Array> =>
  sha256(`midnightt:shared:${coinPublicKeyHex}`);

/** Pads (or truncates) `bytes` to exactly `length` bytes. */
export function padBytes(bytes: Uint8Array, length: number): Uint8Array {
  const result = new Uint8Array(length);
  result.set(bytes.subarray(0, Math.min(bytes.length, length)));
  return result;
}

export interface NftMinterMetadata {
  name: Uint8Array;
  attributes: Uint8Array;
}

export function metadataFromText(name: string, attributes: string): NftMinterMetadata {
  return {
    name: padBytes(utf8Encoder.encode(name), 64),
    attributes: padBytes(utf8Encoder.encode(attributes), 128),
  };
}

export function ipfsCidFromText(cid: string): Uint8Array {
  return padBytes(utf8Encoder.encode(cid), 64);
}
