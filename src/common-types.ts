import { Contract } from '../managed/nft-minter/contract/index.js';
import type { ProvableCircuitId } from '@midnight-ntwrk/compact-js';
import type { DeployedContract, FoundContract } from '@midnight-ntwrk/midnight-js/contracts';
import type { MidnightProviders } from '@midnight-ntwrk/midnight-js/types';
import type { NftMinterPrivateState } from './witnesses.js';

export type NftMinterCircuits = ProvableCircuitId<Contract<NftMinterPrivateState>>;

export const NftMinterPrivateStateId = 'nftMinterPrivateState';

export type NftMinterProviders = MidnightProviders<
  NftMinterCircuits,
  typeof NftMinterPrivateStateId,
  NftMinterPrivateState
>;

export type NftMinterContract = Contract<NftMinterPrivateState>;

export type DeployedNftMinterContract = DeployedContract<NftMinterContract> | FoundContract<NftMinterContract>;
