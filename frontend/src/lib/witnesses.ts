import type { Witnesses } from '../../compiled/contract/index.js';

/**
 * Private (secret) state for an NftMinter contract instance, held only in the
 * caller's wallet. The local/shared secrets are the caller's coin public keys
 * and the token metadata is hashed into the public `metadataCommitments`
 * ledger map — the raw metadata never reaches the ledger.
 */
export type NftMinterPrivateState = {
  readonly local_secret: Uint8Array;
  readonly shared_secret: Uint8Array;
  readonly metadata: { name: Uint8Array; attributes: Uint8Array };
};

export const NftMinterWitnesses: Witnesses<NftMinterPrivateState> = {
  getLocalSecret: ({ privateState }) => [privateState, privateState.local_secret],
  getSharedSecret: ({ privateState }) => [privateState, privateState.shared_secret],
  getMetadata: ({ privateState }) => [privateState, privateState.metadata],
};
