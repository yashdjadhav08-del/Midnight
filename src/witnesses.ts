import type { Witnesses } from '../managed/nft-minter/contract/index.js';

/**
 * Private (secret) state for an NftMinter contract instance. In Midnight a
 * contract is deployed once and its *ledger* is shared; each circuit
 * invocation is witnessed with secrets held in the caller's wallet. For
 * NftMinter those secrets are the caller's coin public keys and the token
 * metadata that is hashed into the `metadataCommitments` ledger map.
 */
export type NftMinterPrivateState = {
  /** The caller's local coin public key (32 bytes). */
  readonly local_secret: Uint8Array;
  /** The caller's shared coin public key (32 bytes). */
  readonly shared_secret: Uint8Array;
  /** Token metadata; `name` is the publicly disclosed token name. */
  readonly metadata: { name: Uint8Array; attributes: Uint8Array };
};

/** Convenience factory for building a private state object. */
export function createNftMinterPrivateState(
  localSecret: Uint8Array,
  sharedSecret: Uint8Array,
  metadata: { name: Uint8Array; attributes: Uint8Array },
): NftMinterPrivateState {
  return {
    local_secret: localSecret,
    shared_secret: sharedSecret,
    metadata,
  };
}

/** Text-encoding helpers for producing the bytes a token's metadata expects. */
export const utf8Encoder = new TextEncoder();
export const utf8Decoder = new TextDecoder();

export const NftMinterWitnesses: Witnesses<NftMinterPrivateState> = {
  getLocalSecret: ({ privateState }) => [privateState, privateState.local_secret],
  getSharedSecret: ({ privateState }) => [privateState, privateState.shared_secret],
  getMetadata: ({ privateState }) => [privateState, privateState.metadata],
};
