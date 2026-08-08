import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MidnightGlobal, MidnightNetwork, MidnightWalletApi } from '../types/midnight';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface UseMidnight {
  wallet: MidnightWalletApi | null;
  address: string | null;
  network: string | null;
  status: ConnectionStatus;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

/**
 * Thin wrapper around the Midnight DApp Connector (`window.midnight`).
 *
 * Wallets are discovered dynamically (`Object.values(window.midnight)`) so we
 * never hardcode a wallet name. The app targets the `preview` network
 * (VITE_NETWORK, default "preview") and validates that the connected wallet is
 * on that network before any contract call is attempted.
 */
export function useMidnight(): UseMidnight {
  const [wallet, setWallet] = useState<MidnightWalletApi | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const expectedNetwork = useMemo<MidnightNetwork>(
    () => ((import.meta.env.VITE_NETWORK as MidnightNetwork | undefined) ?? 'preview'),
    [],
  );

  const findWallet = useCallback((): MidnightWalletApi | null => {
    const g = window as unknown as { midnight?: MidnightGlobal };
    if (!g.midnight) return null;
    const candidates = Object.values(g.midnight);
    return candidates[0] ?? null;
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const connect = useCallback(async () => {
    clearError();
    const w = findWallet();
    if (!w) {
      setStatus('error');
      setError('No Midnight wallet found. Install the Midnight DApp Connector extension and reload.');
      return;
    }
    setStatus('connecting');
    try {
      await w.connect();
      const account = await w.walletAddress();
      if (w.networkId !== expectedNetwork) {
        setStatus('error');
        setError(
          `Network mismatch: wallet is on "${w.networkId}" but this dApp requires "${expectedNetwork}". ` +
            'Switch the wallet network in the extension and reconnect.',
        );
        await w.disconnect().catch(() => undefined);
        return;
      }
      setWallet(w);
      setAddress(account.address);
      setNetwork(w.networkId);
      setStatus('connected');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [clearError, expectedNetwork, findWallet]);

  const disconnect = useCallback(async () => {
    clearError();
    if (wallet) await wallet.disconnect().catch(() => undefined);
    setWallet(null);
    setAddress(null);
    setNetwork(null);
    setStatus('idle');
  }, [clearError, wallet]);

  useEffect(() => {
    // Re-check connection on mount in case the wallet is already connected.
    const w = findWallet();
    if (w) {
      w.isConnected().then((connected) => {
        if (connected) void connect();
      });
    }
  }, [connect, findWallet]);

  return { wallet, address, network, status, error, connect, disconnect };
}
