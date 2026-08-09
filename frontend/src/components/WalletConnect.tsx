import type { UseMidnight } from '../hooks/useMidnight';

interface Props {
  midnight: UseMidnight;
}

function shortAddress(addr: string): string {
  if (addr.length <= 24) return addr;
  return `${addr.slice(0, 12)}…${addr.slice(-8)}`;
}

export default function WalletConnect({ midnight }: Props) {
  const { status, address, network, walletName, error, connect, disconnect } = midnight;

  if (status === 'connected' && address) {
    return (
      <div className="wallet">
        <span className="badge ok">
          {walletName ?? 'Wallet'} · {network ?? 'preview'}
        </span>
        <code title={address}>{shortAddress(address)}</code>
        <button type="button" className="btn" onClick={disconnect}>
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="wallet">
      <button
        type="button"
        className="btn primary"
        onClick={() => void connect()}
        disabled={status === 'connecting'}
      >
        {status === 'connecting' ? 'Connecting…' : 'Connect wallet'}
      </button>
      {error && (
        <p className="status err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
