import { describe, expect, it } from 'vitest';
import { setNetworkId } from '@midnight-ntwrk/midnight-js-network-id';
import {
  NftMinterSimulator,
  ipfsCidFromText,
  metadataFromText,
} from './NftMinterSimulator.js';
import { bytesToHex } from '../src/metadata.js';

setNetworkId('undeployed');

const IPFS_CID = ipfsCidFromText('ipfs://QmSampleCidForTests1234567890');
const EMPTY_BYTES = new Uint8Array(0);
const EMPTY_64 = new Uint8Array(64);

describe('NftMinter smart contract', () => {
  describe('initial state', () => {
    it('starts with an empty ledger', () => {
      const simulator = NftMinterSimulator.create();
      const ledger = simulator.getLedger();
      expect(ledger.nextTokenId).toEqual(0n);
      expect(ledger.tokenOwner.isEmpty()).toBe(true);
      expect(ledger.tokenMetadataUri.isEmpty()).toBe(true);
      expect(ledger.tokenNames.isEmpty()).toBe(true);
      expect(ledger.metadataCommitments.isEmpty()).toBe(true);
      expect(ledger.ownedTokensCount.isEmpty()).toBe(true);
    });
  });

  describe('mint', () => {
    it('mints a token owned by the minter', () => {
      const simulator = NftMinterSimulator.create();
      const tokenId = simulator.mint(simulator.ownPublicKey, IPFS_CID);

      const ledger = simulator.getLedger();
      expect(tokenId).toEqual(0n);
      expect(ledger.nextTokenId).toEqual(1n);
      expect(ledger.tokenOwner.member(tokenId)).toBe(true);
      expect(ledger.tokenOwner.lookup(tokenId)).not.toEqual(0n);
      expect(ledger.tokenMetadataUri.lookup(tokenId)).toEqual(IPFS_CID);
      expect(ledger.metadataCommitments.member(tokenId)).toBe(true);
      expect(ledger.metadataCommitments.lookup(tokenId)).not.toEqual(0n);

      expect(simulator.ownerOf(tokenId)).toEqual(ledger.tokenOwner.lookup(tokenId));
      expect(simulator.tokenUri(tokenId)).toEqual(IPFS_CID);
      expect(simulator.tokenName(tokenId)).toEqual(EMPTY_64);
      expect(simulator.balanceOf(simulator.ownPublicKey)).toEqual(1n);
    });

    it('mints distinct tokens with monotonically increasing ids', () => {
      const simulator = NftMinterSimulator.create();
      const tokenId1 = simulator.mint(simulator.ownPublicKey, IPFS_CID);
      const tokenId2 = simulator.mint(simulator.ownPublicKey, IPFS_CID);

      expect(tokenId1).toEqual(0n);
      expect(tokenId2).toEqual(1n);
      expect(simulator.getLedger().nextTokenId).toEqual(2n);
      expect(simulator.getLedger().tokenOwner.member(0n)).toBe(true);
      expect(simulator.getLedger().tokenOwner.member(1n)).toBe(true);
      expect(simulator.balanceOf(simulator.ownPublicKey)).toEqual(2n);
    });

    it('rejects minting with an empty recipient', () => {
      const simulator = NftMinterSimulator.create();
      expect(() => simulator.mint({ bytes: new Uint8Array(32) }, IPFS_CID)).toThrow();
    });

    it('rejects minting with an empty IPFS CID', () => {
      const simulator = NftMinterSimulator.create();
      expect(() => simulator.mint(simulator.ownPublicKey, EMPTY_64)).toThrow();
    });

    it('rejects minting with an empty metadata name', () => {
      const simulator = NftMinterSimulator.create(undefined, metadataFromText('', '{}'));
      expect(() => simulator.mint(simulator.ownPublicKey, IPFS_CID)).toThrow();
    });
  });

  describe('discloseName', () => {
    it('keeps the name private until the owner opts in', () => {
      const metadata = metadataFromText('Midnightt #1', '{"trait":"midnight-blue"}');
      const simulator = NftMinterSimulator.create(undefined, metadata);
      const tokenId = simulator.mint(simulator.ownPublicKey, IPFS_CID);

      expect(simulator.tokenName(tokenId)).toEqual(EMPTY_64);

      simulator.discloseName(tokenId);

      expect(simulator.tokenName(tokenId)).toEqual(metadata.name);
      expect(simulator.getLedger().tokenNames.lookup(tokenId)).toEqual(metadata.name);
    });

    it('rejects disclosing a name by a non-owner', () => {
      const alice = NftMinterSimulator.create('0'.repeat(64));
      const bob = NftMinterSimulator.create('1'.repeat(64));
      const tokenId = alice.mint(alice.ownPublicKey, IPFS_CID);

      expect(() => bob.discloseName(tokenId)).toThrow();
    });
  });

  describe('transfer', () => {
    it('moves a token from one owner to another', () => {
      const alice = NftMinterSimulator.create('0'.repeat(64));
      const bob = NftMinterSimulator.create('1'.repeat(64));
      const tokenId = alice.mint(alice.ownPublicKey, IPFS_CID);

      expect(alice.balanceOf(alice.ownPublicKey)).toEqual(1n);

      alice.transfer(bob.ownPublicKey, tokenId);

      expect(alice.balanceOf(alice.ownPublicKey)).toEqual(0n);
      // Alice can still count Bob's tokens through their shared secret.
      expect(alice.balanceOf(bob.ownPublicKey)).toEqual(1n);
      expect(alice.getLedger().tokenOwner.member(tokenId)).toBe(true);
      expect(alice.ownerOf(tokenId)).not.toEqual(0n);
    });

    it('hides balances from parties without the shared secret', () => {
      const alice = NftMinterSimulator.create('0'.repeat(64));
      const bob = NftMinterSimulator.create('1'.repeat(64));
      const carol = NftMinterSimulator.create('2'.repeat(64));
      const tokenId = alice.mint(alice.ownPublicKey, IPFS_CID);
      alice.transfer(bob.ownPublicKey, tokenId);

      // Carol was not involved in the transfer, so she cannot re-derive
      // Bob's owner hash-key and observes an empty balance.
      expect(carol.balanceOf(bob.ownPublicKey)).toEqual(0n);
    });

    it('rejects transferring a token the sender does not own', () => {
      const alice = NftMinterSimulator.create('0'.repeat(64));
      const bob = NftMinterSimulator.create('1'.repeat(64));
      const tokenId = alice.mint(alice.ownPublicKey, IPFS_CID);

      expect(() => bob.transfer(alice.ownPublicKey, tokenId)).toThrow();
    });

    it('rejects transferring with an empty recipient', () => {
      const alice = NftMinterSimulator.create('0'.repeat(64));
      const tokenId = alice.mint(alice.ownPublicKey, IPFS_CID);

      expect(() => alice.transfer({ bytes: new Uint8Array(32) }, tokenId)).toThrow();
    });
  });

  describe('read circuits', () => {
    it('returns the default values for non-existent tokens', () => {
      const simulator = NftMinterSimulator.create();
      expect(() => simulator.ownerOf(0n)).toThrow();
      expect(() => simulator.tokenUri(0n)).toThrow();
      expect(simulator.tokenName(0n)).toEqual(EMPTY_64);
      expect(simulator.balanceOf(simulator.ownPublicKey)).toEqual(0n);
    });
  });

  describe('privacy', () => {
    it('never places private metadata or secrets on the ledger', () => {
      const name = 'My Secret Moon';
      const attributes = '{"rarity":"legendary","color":"midnight-blue"}';
      const simulator = NftMinterSimulator.create('0'.repeat(64), metadataFromText(name, attributes));
      const tokenId = simulator.mint(simulator.ownPublicKey, IPFS_CID);
      const ledger = simulator.getLedger();

      const ownerHashKey = ledger.tokenOwner.lookup(tokenId);
      const commitment = ledger.metadataCommitments.lookup(tokenId);

      // The raw metadata bytes must not equal any on-chain byte value.
      expect(bytesToHex(ledger.tokenMetadataUri.lookup(tokenId))).not.toContain(bytesToHex(metadataFromText(name, attributes).name));
      expect(bytesToHex(ledger.tokenMetadataUri.lookup(tokenId))).not.toContain(bytesToHex(metadataFromText(name, attributes).attributes));

      // The private name is not in the ledger until disclosed.
      expect(ledger.tokenNames.member(tokenId)).toBe(false);

      // The owner hash-key is an opaque fingerprint — it must not equal the
      // raw local or shared secret bytes.
      const secretHex = bytesToHex(simulator.localSecret);
      const sharedHex = bytesToHex(simulator.sharedSecret);
      expect(ownerHashKey.toString()).not.toBe(secretHex);
      expect(ownerHashKey.toString()).not.toBe(sharedHex);

      // The metadata commitment is a hash, not the raw metadata — it must
      // differ from both the raw name and raw attributes.
      const nameCommitment = BigInt('0x' + bytesToHex(metadataFromText(name, attributes).name));
      const attrsCommitment = BigInt('0x' + bytesToHex(metadataFromText(name, attributes).attributes));
      expect(commitment).not.toBe(nameCommitment);
      expect(commitment).not.toBe(attrsCommitment);
    });
  });
});
