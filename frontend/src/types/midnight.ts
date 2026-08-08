// DApp Connector (window.midnight) type declarations.
// The Midnight DApp Connector wallet exposes a global `window.midnight`
// namespace. We discover it dynamically via Object.values(window.midnight),
// so we never hardcode a wallet name.
export type MidnightNetwork = 'testnet' | 'preview' | 'undeployed' | 'devnet';

export interface WalletAccount {
  address: string;
  publicKey: Uint8Array;
}

export interface MidnightWalletApi {
  readonly networkId: MidnightNetwork;
  walletAddress(): Promise<WalletAccount>;
  isConnected(): Promise<boolean>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
}

export interface MidnightGlobal {
  [key: string]: MidnightWalletApi | undefined;
}
