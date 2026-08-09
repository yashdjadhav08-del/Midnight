import type { ContractAddress, SigningKey } from '@midnight-ntwrk/midnight-js-protocol/compact-runtime';
import type {
  ExportPrivateStatesOptions,
  ExportSigningKeysOptions,
  ImportPrivateStatesOptions,
  ImportPrivateStatesResult,
  ImportSigningKeysOptions,
  ImportSigningKeysResult,
  PrivateStateExport,
  PrivateStateProvider,
  SigningKeyExport,
} from '@midnight-ntwrk/midnight-js-types';

/**
 * An in-memory PrivateStateProvider for the browser.
 *
 * The DApp Connector wallet owns the signing keys and performs balancing via
 * balanceUnsealedTransaction, so this provider only needs to track the
 * contract's private state (witness secrets) for the current session. State is
 * kept in memory for the lifetime of the page; it is deliberately never
 * written to storage, keeping private witnesses private.
 */
export class MemoryPrivateStateProvider<PS = unknown> implements PrivateStateProvider<string, PS> {
  private contractAddress: ContractAddress | null = null;
  private readonly states = new Map<string, PS>();
  private readonly signingKeys = new Map<string, SigningKey>();

  setContractAddress(address: ContractAddress): void {
    this.contractAddress = address;
  }

  private requireAddress(): string {
    if (!this.contractAddress) {
      throw new Error('MemoryPrivateStateProvider.setContractAddress must be called first');
    }
    return String(this.contractAddress);
  }

  async set(privateStateId: string, state: PS): Promise<void> {
    this.states.set(`${this.requireAddress()}:${privateStateId}`, state);
  }

  async get(privateStateId: string): Promise<PS | null> {
    const value = this.states.get(`${this.requireAddress()}:${privateStateId}`);
    return value === undefined ? null : value;
  }

  async remove(privateStateId: string): Promise<void> {
    this.states.delete(`${this.requireAddress()}:${privateStateId}`);
  }

  async clear(): Promise<void> {
    this.states.clear();
  }

  async setSigningKey(address: ContractAddress, signingKey: SigningKey): Promise<void> {
    this.signingKeys.set(String(address), signingKey);
  }

  async getSigningKey(address: ContractAddress): Promise<SigningKey | null> {
    return this.signingKeys.get(String(address)) ?? null;
  }

  async removeSigningKey(address: ContractAddress): Promise<void> {
    this.signingKeys.delete(String(address));
  }

  async clearSigningKeys(): Promise<void> {
    this.signingKeys.clear();
  }

  async exportPrivateStates(_options?: ExportPrivateStatesOptions): Promise<PrivateStateExport> {
    throw new Error('MemoryPrivateStateProvider does not support exporting private states');
  }

  async importPrivateStates(
    _exportData: PrivateStateExport,
    _options?: ImportPrivateStatesOptions,
  ): Promise<ImportPrivateStatesResult> {
    throw new Error('MemoryPrivateStateProvider does not support importing private states');
  }

  async exportSigningKeys(_options?: ExportSigningKeysOptions): Promise<SigningKeyExport> {
    throw new Error('MemoryPrivateStateProvider does not support exporting signing keys');
  }

  async importSigningKeys(
    _exportData: SigningKeyExport,
    _options?: ImportSigningKeysOptions,
  ): Promise<ImportSigningKeysResult> {
    throw new Error('MemoryPrivateStateProvider does not support importing signing keys');
  }
}
