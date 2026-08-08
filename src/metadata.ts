import { createHash } from 'node:crypto';

export const utf8Encoder = new TextEncoder();
export const utf8Decoder = new TextDecoder();

/** Pads (or truncates) `bytes` to exactly `length` bytes. */
export function padBytes(bytes: Uint8Array, length: number): Uint8Array {
  const result = new Uint8Array(length);
  result.set(bytes.subarray(0, Math.min(bytes.length, length)));
  return result;
}

export type NftMinterMetadata = {
  name: Uint8Array;
  attributes: Uint8Array;
};

export function metadataFromText(name: string, attributes: string): NftMinterMetadata {
  return {
    name: padBytes(utf8Encoder.encode(name), 64),
    attributes: padBytes(utf8Encoder.encode(attributes), 128),
  };
}

export function ipfsCidFromText(cid: string): Uint8Array {
  return padBytes(utf8Encoder.encode(cid), 64);
}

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

/** Deterministic 32-byte secret derived from an identity string. */
export function secretFromSeed(seed: string): Uint8Array {
  return new Uint8Array(createHash('sha256').update(`midnightt:${seed}`).digest());
}

/**
 * A per-identity "pairwise" shared secret. The owner hash-key of a token
 * minted/given to someone else is generateHashKey(otherPub.bytes, myShared),
 * so only a party holding the same shared secret can re-derive it.
 */
export function sharedSecretFromSeed(seed: string): Uint8Array {
  return secretFromSeed(`${seed}:shared`);
}
