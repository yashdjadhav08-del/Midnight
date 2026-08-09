import { useCallback, useState } from 'react';
import type { ConnectedAPI, InitialAPI, MidnightGlobal, MidnightNetwork } from '../types/midnight';
import { buildProviders, type NftMinterProviders } from '../lib/providers';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface UseMidnight {
  connected: ConnectedAPI | null;
  providers: NftMinterProviders | null;
  walletName: string | null;
  address: string | null;
  network: string | null;
  status: ConnectionStatus;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const findInitialAPIs = (): InitialAPI[] => {
  const g = window as unknown as { midnight?: MidnightGlobal };
  if (!g.midnight) return [];
  const apis: InitialAPI[] = [];
  for (const key of Object.keys(g.midnight)) {
    const candidate = g.midnight[key];
    if (
      candidate &&
      typeof candidate === 'object' &&
      typeof candidate.name === 'string' &&
      typeof candidate.icon === 'string' &&
      typeof candidate.apiVersion === 'string' &&
      typeof candidate.connect === 'function'
    ) {
      apis.push(candidate);
    }
  }
  return apis;
};

/**
 * Thin wrapper around the Midnight DApp Connector.
 *
 * Wallets are discovered dynamically via Object.values(window.midnight) — we
 * never hardcode a wallet name. The app targets the `preview` network
 * (VITE_NETWORK, default "preview"); after connect() we validate the wallet's
 * network via getConnectionStatus() and refuse to proceed on a mismatch.
 */
export function useMidnight(): UseMidnight {
  const [initial, setInitial] = useState<InitialAPI | null>(null);
  const [connected, setConnected] = useState<ConnectedAPI | null>(null);
  const [providers, setProviders] = useState<NftMinterProviders | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const expectedNetwork = (import.meta.env.VITE_NETWORK as MidnightNetwork | undefined) ?? 'preview';

  const connect = useCallback(async () => {
    const wallet = findInitialAPIs()[0];
    if (!wallet) {
      setStatus('error');
      setError('No Midnight wallet found. Install the Midnight DApp Connector extension and reload.');
      return;
    }
    setInitial(wallet);
    setStatus('connecting');
    setError(null);
    try {
      const api = await wallet.connect(expectedNetwork);
      const statusInfo = await api.getConnectionStatus();
      if (statusInfo && statusInfo.networkId !== expectedNetwork) {
        setStatus('error');
        setError(
          `Network mismatch: wallet is on "${statusInfo.networkId}" but this dApp requires "${expectedNetwork}". ` +
            'Switch the wallet network in the extension and reconnect.',
        );
        return;
      }
      const { unshieldedAddress } = await api.getUnshieldedAddress();
      const builtProviders = await buildProviders(api);
      setConnected(api);
      setProviders(builtProviders);
      setAddress(unshieldedAddress);
      setNetwork(statusInfo?.networkId ?? expectedNetwork);
      setStatus('connected');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [expectedNetwork]);

  const disconnect = useCallback(() => {
    setConnected(null);
    setProviders(null);
    setAddress(null);
    setNetwork(null);
    setStatus('idle');
    setError(null);
  }, []);

  return {
    connected,
    providers,
    walletName: initial?.name ?? null,
    address,
    network,
    status,
    error,
    connect,
    disconnect,
  };
}
