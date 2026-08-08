import { createHash } from 'node:crypto';
import { deployContract, findDeployedContract } from '@midnight-ntwrk/midnight-js/contracts';
import { assertIsContractAddress } from '@midnight-ntwrk/midnight-js/utils';
import { getNetworkId } from '@midnight-ntwrk/midnight-js/network-id';
import { MidnightBech32m, ShieldedAddress } from '@midnight-ntwrk/wallet-sdk-address-format';
import * as NftMinter from '../managed/nft-minter/contract/index.js';
import type { ContractAddress, EncodedCoinPublicKey } from '@midnight-ntwrk/compact-runtime';
import {
  NftMinterPrivateStateId,
  type DeployedNftMinterContract,
  type NftMinterProviders,
} from './common-types.js';
import { createNftMinterPrivateState, type NftMinterPrivateState } from './witnesses.js';
import { bytesToHex, hexToBytes, ipfsCidFromText, metadataFromText, utf8Decoder } from './metadata.js';
import { nftMinterCompiledContract } from './setup.js';

/** Deterministic "pairwise" shared secret derived from the wallet coin public key. */
export const deriveSharedSecret = (coinPublicKeyHex: string): Uint8Array =>
  new Uint8Array(createHash('sha256').update(`midnightt:shared:${coinPublicKeyHex}`).digest());

/** A private state with empty metadata, seeded from the wallet's keys. */
export const createInitialPrivateState = async (providers: NftMinterProviders): Promise<NftMinterPrivateState> => {
  const coinPublicKey = hexToBytes(providers.walletProvider.getCoinPublicKey());
  return createNftMinterPrivateState(coinPublicKey, deriveSharedSecret(bytesToHex(coinPublicKey)), {
    name: new Uint8Array(64),
    attributes: new Uint8Array(128),
  });
};

/**
 * Persist a new private state (e.g. carrying fresh token metadata) under the
 * given contract address so the next call transaction witnesses it.
 */
export const storePrivateState = async (
  providers: NftMinterProviders,
  contractAddress: ContractAddress,
  privateState: NftMinterPrivateState,
): Promise<void> => {
  providers.privateStateProvider.setContractAddress(contractAddress);
  await providers.privateStateProvider.set(NftMinterPrivateStateId, privateState);
};

/** Build and store a private state carrying the metadata for an upcoming mint. */
export const prepareMintPrivateState = async (
  providers: NftMinterProviders,
  contractAddress: ContractAddress,
  name: string,
  attributes: string,
): Promise<void> => {
  const base = await createInitialPrivateState(providers);
  await storePrivateState(providers, contractAddress, {
    ...base,
    metadata: metadataFromText(name, attributes),
  });
};

/** Parse a recipient as either a 64-char hex coin public key or a bech32 shielded address. */
export const parseCoinPublicKey = (input: string): EncodedCoinPublicKey => {
  const clean = input.replace(/^0x/i, '');
  if (/^[0-9a-fA-F]{64}$/.test(clean)) {
    return { bytes: hexToBytes(clean) };
  }
  const shielded = MidnightBech32m.parse(input).decode(ShieldedAddress, getNetworkId());
  return { bytes: hexToBytes(shielded.coinPublicKey.toHexString()) };
};

export const deploy = async (
  providers: NftMinterProviders,
): Promise<DeployedNftMinterContract> => {
  const contract = await deployContract(providers, {
    compiledContract: nftMinterCompiledContract,
    privateStateId: NftMinterPrivateStateId,
    initialPrivateState: await createInitialPrivateState(providers),
  });
  return contract;
};

export const joinContract = async (
  providers: NftMinterProviders,
  contractAddress: string,
): Promise<DeployedNftMinterContract> => {
  const contract = await findDeployedContract(providers, {
    contractAddress,
    compiledContract: nftMinterCompiledContract,
    privateStateId: NftMinterPrivateStateId,
    initialPrivateState: await createInitialPrivateState(providers),
  });
  return contract;
};

export interface TxResult {
  txId: string;
  blockHeight: number;
}

const toTxResult = (txData: { public: { txId: string; blockHeight: number } }): TxResult => ({
  txId: txData.public.txId,
  blockHeight: txData.public.blockHeight,
});

export const mintNft = async (
  providers: NftMinterProviders,
  contract: DeployedNftMinterContract,
  to: string,
  name: string,
  attributes: string,
  cid: string,
): Promise<TxResult> => {
  const contractAddress = contract.deployTxData.public.contractAddress;
  await prepareMintPrivateState(providers, contractAddress, name, attributes);
  const finalized = await contract.callTx.mint(parseCoinPublicKey(to), ipfsCidFromText(cid));
  return toTxResult(finalized);
};

export const transferNft = async (
  contract: DeployedNftMinterContract,
  to: string,
  tokenId: bigint,
): Promise<TxResult> => toTxResult(await contract.callTx.transfer(parseCoinPublicKey(to), tokenId));

export const discloseName = async (
  contract: DeployedNftMinterContract,
  tokenId: bigint,
): Promise<TxResult> => toTxResult(await contract.callTx.discloseName(tokenId));

export type LedgerState = NftMinter.Ledger;

export const getLedgerState = async (
  providers: NftMinterProviders,
  contractAddress: ContractAddress,
): Promise<LedgerState | null> => {
  assertIsContractAddress(contractAddress);
  const state = await providers.publicDataProvider.queryContractState(contractAddress);
  return state != null ? NftMinter.ledger(state.data) : null;
};

export interface TokenInfo {
  tokenId: bigint;
  owner: string | null;
  uri: string | null;
  name: string | null;
}

const bigintToHex = (value: bigint): string => `0x${value.toString(16)}`;

export const describeToken = (ledger: LedgerState, tokenId: bigint): TokenInfo => ({
  tokenId,
  owner: ledger.tokenOwner.member(tokenId) ? bigintToHex(ledger.tokenOwner.lookup(tokenId)) : null,
  uri: ledger.tokenMetadataUri.member(tokenId) ? utf8Decoder.decode(ledger.tokenMetadataUri.lookup(tokenId)).trimEnd() : null,
  name: ledger.tokenNames.member(tokenId) ? utf8Decoder.decode(ledger.tokenNames.lookup(tokenId)).trimEnd() : null,
});

export const mintedTokenCount = (ledger: LedgerState): bigint => ledger.nextTokenId;

/**
 * Compute the owner hash-key for `owner`, mirroring the contract's branches:
 * self → generateHashKey(own, localSecret); other → generateHashKey(other, sharedSecret).
 */
export const balanceOf = (providers: NftMinterProviders, ledger: LedgerState, owner: string): bigint => {
  const ownPub = providers.walletProvider.getCoinPublicKey();
  const ownerPub = parseCoinPublicKey(owner);
  const isSelf = ownerPub.bytes.length === hexToBytes(ownPub).length && bytesToHex(ownerPub.bytes) === ownPub;
  const secret = isSelf ? ownerPub.bytes : deriveSharedSecret(ownPub);
  const hashKey = NftMinter.pureCircuits.generateHashKey(ownerPub.bytes, secret);
  return ledger.ownedTokensCount.member(hashKey) ? ledger.ownedTokensCount.lookup(hashKey).read() : 0n;
};
