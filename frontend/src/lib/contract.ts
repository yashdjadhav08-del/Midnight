import { CompiledContract } from '@midnight-ntwrk/compact-js';
import type { ProvableCircuitId } from '@midnight-ntwrk/compact-js';
import * as NftMinter from '../../compiled/contract/index.js';
import type { NftMinterPrivateState } from './witnesses';
import { NftMinterWitnesses } from './witnesses';

/** Pre-compile the NftMinter contract with the witness implementations. */
export const nftMinterCompiledContract = CompiledContract.make('nftMinter', NftMinter.Contract).pipe(
  CompiledContract.withWitnesses(NftMinterWitnesses),
  // ZK assets are served at runtime by FetchZkConfigProvider, keyed by circuit
  // ID — this path is never read, it only satisfies the compiled-contract type.
  CompiledContract.withCompiledFileAssets('/compiled'),
);

export type NftMinterCircuits = ProvableCircuitId<NftMinter.Contract<NftMinterPrivateState>>;
