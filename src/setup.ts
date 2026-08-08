import { CompiledContract } from '@midnight-ntwrk/compact-js';
import { httpClientProofProvider } from '@midnight-ntwrk/midnight-js-http-client-proof-provider';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnight-ntwrk/midnight-js-level-private-state-provider';
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';
import { Buffer } from 'buffer';
import * as NftMinter from '../managed/nft-minter/contract/index.js';
import {
  NftMinterCircuits,
  NftMinterPrivateStateId,
  type NftMinterProviders,
} from './common-types.js';
import { type Config, contractConfig } from './network.js';
import { createWalletAndMidnightProvider, type WalletContext } from './wallet.js';
import { NftMinterWitnesses } from './witnesses.js';

/**
 * Pre-compile the NftMinter contract with ZK circuit assets. The witnesses
 * provide the private inputs (local/shared secrets and token metadata);
 * proofs are generated server-side by the proof server from the compiled
 * circuits, public and private transcripts.
 */
export const nftMinterCompiledContract = CompiledContract.make('nftMinter', NftMinter.Contract).pipe(
  CompiledContract.withWitnesses(NftMinterWitnesses),
  CompiledContract.withCompiledFileAssets(contractConfig.zkConfigPath),
);

/**
 * Configure all midnight-js providers needed for contract deployment and
 * interaction. This wires together the wallet, proof server, indexer, and
 * private state storage.
 */
export const configureProviders = async (ctx: WalletContext, config: Config): Promise<NftMinterProviders> => {
  const walletAndMidnightProvider = await createWalletAndMidnightProvider(ctx);
  const zkConfigProvider = new NodeZkConfigProvider<NftMinterCircuits>(contractConfig.zkConfigPath);
  // accountId and privateStoragePasswordProvider are required by levelPrivateStateProvider.
  // The coin public key is encoded as base64 for the password — base64 output covers all
  // four character classes and avoids repeated-character runs found in raw hex strings.
  const accountId = walletAndMidnightProvider.getCoinPublicKey();
  const storagePassword = `${Buffer.from(accountId, 'hex').toString('base64')}!`;
  return {
    privateStateProvider: levelPrivateStateProvider<typeof NftMinterPrivateStateId>({
      privateStateStoreName: contractConfig.privateStateStoreName,
      accountId,
      privateStoragePasswordProvider: () => storagePassword,
    }),
    publicDataProvider: indexerPublicDataProvider(config.indexer, config.indexerWS),
    zkConfigProvider,
    proofProvider: httpClientProofProvider(config.proofServer, zkConfigProvider),
    walletProvider: walletAndMidnightProvider,
    midnightProvider: walletAndMidnightProvider,
  };
};
