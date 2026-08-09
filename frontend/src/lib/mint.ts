import { findDeployedContract } from '@midnight-ntwrk/midnight-js/contracts';
import { parseCoinPublicKeyToHex } from '@midnight-ntwrk/midnight-js-utils';
import { getNetworkId } from '@midnight-ntwrk/midnight-js-network-id';
import type { NftMinterProviders } from './providers';
import { nftMinterCompiledContract } from './contract';
import { NftMinterPrivateStateId } from './types';
import { type NftMinterPrivateState } from './witnesses';
import { deriveSharedSecret, hexToBytes, metadataFromText, ipfsCidFromText, bytesToHex } from './crypto';

/** Convert a wallet coin public key (hex or Bech32m) to its 32 raw bytes. */
export const coinPublicKeyBytes = (key: string): Uint8Array =>
  hexToBytes(parseCoinPublicKeyToHex(key, getNetworkId()));

export const createInitialPrivateState = async (
  providers: NftMinterProviders,
): Promise<NftMinterPrivateState> => {
  const coinPublicKey = coinPublicKeyBytes(providers.walletProvider.getCoinPublicKey());
  const sharedSecret = await deriveSharedSecret(bytesToHex(coinPublicKey));
  return {
    local_secret: coinPublicKey,
    shared_secret: sharedSecret,
    metadata: { name: new Uint8Array(64), attributes: new Uint8Array(128) },
  };
};

export const prepareMintPrivateState = async (
  providers: NftMinterProviders,
  contractAddress: string,
  name: string,
  attributes: string,
): Promise<void> => {
  const base = await createInitialPrivateState(providers);
  providers.privateStateProvider.setContractAddress(contractAddress as never);
  await providers.privateStateProvider.set(NftMinterPrivateStateId, {
    ...base,
    metadata: metadataFromText(name, attributes),
  });
};

export const joinContract = async (
  providers: NftMinterProviders,
  contractAddress: string,
) => {
  const contract = await findDeployedContract(providers, {
    contractAddress,
    compiledContract: nftMinterCompiledContract,
    privateStateId: NftMinterPrivateStateId,
    initialPrivateState: await createInitialPrivateState(providers),
  });
  return contract;
};

export interface MintResult {
  txId: string;
  blockHeight: number;
}

export const mintNft = async (
  providers: NftMinterProviders,
  contractAddress: string,
  input: { tokenId: bigint; name: string; uri: string; attributes: string },
): Promise<MintResult> => {
  const contract = await joinContract(providers, contractAddress);
  const callContractAddress = contract.deployTxData.public.contractAddress;
  await prepareMintPrivateState(providers, String(callContractAddress), input.name, input.attributes);
  const finalized = await contract.callTx.mint(
    { bytes: coinPublicKeyBytes(providers.walletProvider.getCoinPublicKey()) },
    ipfsCidFromText(input.uri),
  );
  return {
    txId: finalized.public.txId,
    blockHeight: finalized.public.blockHeight,
  };
};
