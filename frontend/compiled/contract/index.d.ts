import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export type Witnesses<PS> = {
  getLocalSecret(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getSharedSecret(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getMetadata(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, { name: Uint8Array,
                                                                            attributes: Uint8Array
                                                                          }];
}

export type ImpureCircuits<PS> = {
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { bytes: Uint8Array },
       ipfsCid_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           to_0: { bytes: Uint8Array },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, bigint>;
  tokenUri(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  tokenName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { bytes: Uint8Array }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type ProvableCircuits<PS> = {
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { bytes: Uint8Array },
       ipfsCid_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           to_0: { bytes: Uint8Array },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, bigint>;
  tokenUri(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  tokenName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { bytes: Uint8Array }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type PureCircuits = {
  commitMetadata(metadata_0: { name: Uint8Array, attributes: Uint8Array }): bigint;
  generateHashKey(pK1_0: Uint8Array, pK2_0: Uint8Array): bigint;
}

export type Circuits<PS> = {
  commitMetadata(context: __compactRuntime.CircuitContext<PS>,
                 metadata_0: { name: Uint8Array, attributes: Uint8Array }): __compactRuntime.CircuitResults<PS, bigint>;
  generateHashKey(context: __compactRuntime.CircuitContext<PS>,
                  pK1_0: Uint8Array,
                  pK2_0: Uint8Array): __compactRuntime.CircuitResults<PS, bigint>;
  mint(context: __compactRuntime.CircuitContext<PS>,
       to_0: { bytes: Uint8Array },
       ipfsCid_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  transfer(context: __compactRuntime.CircuitContext<PS>,
           to_0: { bytes: Uint8Array },
           tokenId_0: bigint): __compactRuntime.CircuitResults<PS, []>;
  ownerOf(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, bigint>;
  tokenUri(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  tokenName(context: __compactRuntime.CircuitContext<PS>, tokenId_0: bigint): __compactRuntime.CircuitResults<PS, Uint8Array>;
  balanceOf(context: __compactRuntime.CircuitContext<PS>,
            owner_0: { bytes: Uint8Array }): __compactRuntime.CircuitResults<PS, bigint>;
}

export type Ledger = {
  tokenOwner: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): bigint;
    [Symbol.iterator](): Iterator<[bigint, bigint]>
  };
  tokenMetadataUri: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): Uint8Array;
    [Symbol.iterator](): Iterator<[bigint, Uint8Array]>
  };
  tokenNames: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): Uint8Array;
    [Symbol.iterator](): Iterator<[bigint, Uint8Array]>
  };
  metadataCommitments: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): bigint;
    [Symbol.iterator](): Iterator<[bigint, bigint]>
  };
  readonly nextTokenId: bigint;
  ownedTokensCount: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): { read(): bigint }
  };
}

export type ContractReferenceLocations = any;

export declare const contractReferenceLocations : ContractReferenceLocations;

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>): __compactRuntime.ConstructorResult<PS>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
