import { FetchZkConfigProvider } from '@midnight-ntwrk/midnight-js-fetch-zk-config-provider';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { getNetworkId, setNetworkId } from '@midnight-ntwrk/midnight-js-network-id';
import type { MidnightProviders, ProofProvider, WalletProvider, MidnightProvider } from '@midnight-ntwrk/midnight-js/types';
import { createProofProvider } from '@midnight-ntwrk/midnight-js/types';
import { Transaction } from '@midnight-ntwrk/ledger-v8';
import type { ConnectedAPI } from '../types/midnight';
import { bytesToHex, hexToBytes } from './crypto';
import { MemoryPrivateStateProvider } from './privateStateProvider';
import { NftMinterPrivateStateId } from './types';
import { type NftMinterPrivateState } from './witnesses';
import type { NftMinterCircuits } from './contract';

export type NftMinterProviders = MidnightProviders<
  NftMinterCircuits,
  typeof NftMinterPrivateStateId,
  NftMinterPrivateState
>;

/**
 * Build all midnight-js providers from a connected DApp Connector wallet.
 *
 * - ZK artifacts are fetched from our own origin under `/compiled/` (served
 *   from `frontend/public/compiled`) so the browser never talks to a third
 *   party for the contract's circuits.
 * - Proving is delegated to the wallet via `getProvingProvider`, which also
 *   pays fees — the DApp never touches DUST.
 * - Public data comes from the indexer URI the wallet reports in
 *   `getConfiguration()`.
 */
export async function buildProviders(connected: ConnectedAPI): Promise<NftMinterProviders> {
  const config = await connected.getConfiguration();
  setNetworkId(config.networkId);

  const indexerUri = config.indexerUri ?? `${window.location.origin}/indexer`;
  const indexerWsUri = config.indexerWsUri ?? indexerUri.replace(/^http/, 'ws');

  const zkConfigProvider = new FetchZkConfigProvider<NftMinterCircuits>(
    `${window.location.origin}/compiled/`,
    fetch.bind(window),
  );
  const publicDataProvider = indexerPublicDataProvider(indexerUri, indexerWsUri, WebSocket as never);

  const { shieldedCoinPublicKey, shieldedEncryptionPublicKey } = await connected.getShieldedAddresses();
  const walletProvider: WalletProvider = {
    getCoinPublicKey: () => shieldedCoinPublicKey,
    getEncryptionPublicKey: () => shieldedEncryptionPublicKey,
    balanceTx: async (tx) => {
      const result = await connected.balanceUnsealedTransaction(bytesToHex(tx.serialize()));
      return Transaction.deserialize('signature', 'proof', 'binding', hexToBytes(result.tx)) as never;
    },
  };

  const provingProvider = await connected.getProvingProvider(zkConfigProvider.asKeyMaterialProvider());
  const proofProvider: ProofProvider = createProofProvider(provingProvider);

  const midnightProvider: MidnightProvider = {
    submitTx: async (tx) => {
      const txId = tx.identifiers()[0];
      await connected.submitTransaction(bytesToHex(tx.serialize()));
      return txId;
    },
  };

  return {
    privateStateProvider: new MemoryPrivateStateProvider<NftMinterPrivateState>(),
    publicDataProvider,
    zkConfigProvider,
    proofProvider,
    walletProvider,
    midnightProvider,
  };
}

export const networkId = (): string => getNetworkId();
