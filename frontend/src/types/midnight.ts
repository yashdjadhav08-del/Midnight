// Midnight DApp Connector API type declarations.
// The wallet injects an InitialAPI at `window.midnight.{someWalletId}`.
// `connect(networkId)` resolves to a ConnectedAPI that the dApp can use to
// read addresses, check connection status, and (via midnight-js providers)
// prove, balance and submit transactions.

export type MidnightNetwork = 'testnet' | 'preview' | 'preprod' | 'undeployed' | 'devnet';

export interface ConnectionStatus {
  networkId: MidnightNetwork;
}

export interface ServiceUriConfig {
  indexerUri?: string;
  indexerWsUri?: string;
  proverServerUri?: string;
  substrateNodeUri?: string;
  networkId: MidnightNetwork;
}

export interface ConnectedAPI {
  getUnshieldedAddress(): Promise<{ unshieldedAddress: string }>;
  getShieldedAddresses(): Promise<{
    shieldedAddress: string;
    shieldedCoinPublicKey: string;
    shieldedEncryptionPublicKey: string;
  }>;
  getDustAddress(): Promise<{ dustAddress: string }>;
  getConfiguration(): Promise<ServiceUriConfig>;
  getConnectionStatus(): Promise<ConnectionStatus | null>;
  balanceUnsealedTransaction(tx: string, options?: { payFees?: boolean }): Promise<{ tx: string }>;
  submitTransaction(tx: string): Promise<void>;
  getProvingProvider(keyMaterialProvider: {
    getZKIR(circuitId: string): Promise<Uint8Array>;
    getProverKey(circuitId: string): Promise<Uint8Array>;
    getVerifierKey(circuitId: string): Promise<Uint8Array>;
  }): Promise<{
    prove(serializedPreimage: Uint8Array, keyLocation: string): Promise<Uint8Array>;
    check(serializedPreimage: Uint8Array, keyLocation: string): Promise<(bigint | undefined)[]>;
  }>;
}

export interface InitialAPI {
  readonly name: string;
  readonly icon: string;
  readonly apiVersion: string;
  connect(networkId: MidnightNetwork): Promise<ConnectedAPI>;
}

export interface MidnightGlobal {
  [walletId: string]: InitialAPI | undefined;
}
