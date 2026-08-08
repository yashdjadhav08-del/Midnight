import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pino } from 'pino';
import { getNetworkId } from '@midnight-ntwrk/midnight-js/network-id';
import { getConfig, type Config } from './network.js';
import {
  buildFreshWallet,
  buildWalletAndWaitForFunds,
  setLogger,
  type BuiltWallet,
  type WalletContext,
} from './wallet.js';
import { configureProviders } from './setup.js';
import {
  deploy,
  joinContract,
  mintNft,
  transferNft,
  discloseName,
  getLedgerState,
  describeToken,
  mintedTokenCount,
  balanceOf,
} from './deploy.js';
import type { DeployedNftMinterContract, NftMinterProviders } from './common-types.js';

const SEED_FILE = path.resolve(process.cwd(), 'seed.txt');
const CONTRACT_FILE = path.resolve(process.cwd(), 'contract.txt');

const loadSeed = (): string => {
  if (!existsSync(SEED_FILE)) {
    throw new Error('No wallet seed found. Run `npm run cli wallet create` first.');
  }
  return readFileSync(SEED_FILE, 'utf8').trim();
};

const saveSeed = (seed: string): void => {
  writeFileSync(SEED_FILE, `${seed}\n`);
  console.log(`  Seed saved to ${SEED_FILE}`);
};

const loadContractAddress = (): string => {
  if (!existsSync(CONTRACT_FILE)) {
    throw new Error(
      'No contract address stored. Run `npm run cli deploy` or `npm run cli join <address>` first (or pass --address).',
    );
  }
  return readFileSync(CONTRACT_FILE, 'utf8').trim();
};

const getAddressArg = (args: string[]): string => {
  const idx = args.indexOf('--address');
  return idx >= 0 && args[idx + 1] ? args[idx + 1]! : loadContractAddress();
};

const networkArg = (args: string[]): string => {
  const idx = args.indexOf('--network');
  return idx >= 0 && args[idx + 1] ? args[idx + 1]! : 'undeployed';
};

let ctxCache: WalletContext | undefined;
let providersCache: NftMinterProviders | undefined;

const getContext = async (config: Config, seed: string, opts: Parameters<typeof buildWalletAndWaitForFunds>[2] = {}) => {
  if (!ctxCache) {
    ctxCache = await buildWalletAndWaitForFunds(config, seed, opts);
  }
  return ctxCache;
};

const getProviders = async (config: Config, seed: string): Promise<NftMinterProviders> => {
  if (!providersCache) {
    const ctx = await getContext(config, seed, { waitForFundsAndRegisterDust: false });
    providersCache = await configureProviders(ctx, config);
  }
  return providersCache;
};

const DIV = '──────────────────────────────────────────────────────────────';

const printTx = (label: string, tx: { txId: string; blockHeight: number }): void => {
  console.log(`
${DIV}
  ${label}
${DIV}
  Transaction: ${tx.txId}
  Block:       ${tx.blockHeight}
${DIV}
`);
};

const printToken = (info: ReturnType<typeof describeToken>): void => {
  console.log(`
  Token #${info.tokenId}
  ├─ Owner: ${info.owner ?? 'unknown'}
  ├─ Name:  ${info.name ?? 'not disclosed'}
  └─ URI:   ${info.uri ?? 'unknown'}
`);
};

const printUsage = (): void => {
  console.log(`
Midnightt — a private NFT minter on Midnight

Usage:
  npm run cli wallet create                          Create a new wallet (prints a seed to save)
  npm run cli wallet restore <seed>                  Restore a wallet from a hex seed
  npm run cli wallet summary                         Show wallet addresses and balances
  npm run cli deploy                                 Deploy the NftMinter contract
  npm run cli join <address>                         Join an existing contract
  npm run cli mint <to> <name> <attributes> <cid>    Mint an NFT (to = 64-hex coin public key or bech32)
  npm run cli transfer <to> <tokenId>                Transfer a token
  npm run cli disclose <tokenId>                     Publish the token name to the ledger
  npm run cli owner <tokenId>                        Read the owner hash of a token
  npm run cli uri <tokenId>                          Read the token metadata URI
  npm run cli name <tokenId>                         Read the published token name
  npm run cli balance <owner>                        Read the token balance for an owner
  npm run cli status                                 Show contract status and minted token count
  npm run cli network                                Show local stack endpoints

  Operations against a non-stored contract take an optional --address <addr>.

  All commands accept an optional --network <undeployed|preview> flag
  (default: undeployed). Pass it after the double-dash, e.g.:
    npm run cli deploy -- --network preview
`);
};

const main = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const cmd = args[0];
  setLogger(pino({ level: 'silent' }));

  if (!cmd) {
    printUsage();
    return;
  }

  const config = getConfig(networkArg(args));

  try {
    switch (cmd) {
      case 'network': {
        console.log(`
${DIV}
  Midnightt network
${DIV}
  network:  ${getNetworkId()}
  indexer:  ${config.indexer}
  indexerWS:${config.indexerWS}
  node:     ${config.node}
  proof:    ${config.proofServer}
${DIV}
`);
        return;
      }

      case 'wallet': {
        const sub = args[1];
        if (sub === 'create') {
          const built = await buildFreshWallet(config);
          saveSeed(built.seed);
          return;
        }
        if (sub === 'restore') {
          const seed = args[2];
          if (!seed) {
            throw new Error('Usage: npm run cli wallet restore <seed>');
          }
          const built: BuiltWallet = await buildWalletAndWaitForFunds(config, seed);
          saveSeed(built.seed);
          return;
        }
        if (sub === 'summary') {
          const seed = loadSeed();
          const built = await buildWalletAndWaitForFunds(config, seed, { waitForFundsAndRegisterDust: false });
          console.log(`\n  Wallet seed: ${built.seed}\n`);
          return;
        }
        throw new Error('Usage: npm run cli wallet <create|restore|summary>');
      }

      case 'deploy': {
        const seed = loadSeed();
        await getContext(config, seed);
        const providers = await getProviders(config, seed);
        const contract = await deploy(providers);
        writeFileSync(CONTRACT_FILE, `${contract.deployTxData.public.contractAddress}\n`);
        console.log(`
${DIV}
  Contract deployed
${DIV}
  Address: ${contract.deployTxData.public.contractAddress}
  (stored in ${CONTRACT_FILE})
${DIV}
`);
        return;
      }

      case 'join': {
        const address = args[1];
        if (!address) {
          throw new Error('Usage: npm run cli join <address>');
        }
        const seed = loadSeed();
        await getContext(config, seed);
        const providers = await getProviders(config, seed);
        const contract = await joinContract(providers, address);
        writeFileSync(CONTRACT_FILE, `${contract.deployTxData.public.contractAddress}\n`);
        console.log(`
${DIV}
  Contract joined
${DIV}
  Address: ${contract.deployTxData.public.contractAddress}
${DIV}
`);
        return;
      }

      case 'mint': {
        const to = args[1];
        const name = args[2];
        const attributes = args[3];
        const cid = args[4];
        if (!to || !name || !attributes || !cid) {
          throw new Error('Usage: npm run cli mint <to> <name> <attributes> <cid>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const contract = await loadContract(providers, getAddressArg(args));
        printTx('Mint', await mintNft(providers, contract, to, name, attributes, cid));
        return;
      }

      case 'transfer': {
        const to = args[1];
        const tokenId = args[2];
        if (!to || tokenId === undefined) {
          throw new Error('Usage: npm run cli transfer <to> <tokenId>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const contract = await loadContract(providers, getAddressArg(args));
        printTx('Transfer', await transferNft(contract, to, BigInt(tokenId)));
        return;
      }

      case 'disclose': {
        const tokenId = args[1];
        if (tokenId === undefined) {
          throw new Error('Usage: npm run cli disclose <tokenId>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const contract = await loadContract(providers, getAddressArg(args));
        printTx('Disclose name', await discloseName(contract, BigInt(tokenId)));
        return;
      }

      case 'owner': {
        const tokenId = args[1];
        if (tokenId === undefined) {
          throw new Error('Usage: npm run cli owner <tokenId>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const ledger = await requireLedger(providers, getAddressArg(args));
        printToken(describeToken(ledger, BigInt(tokenId)));
        return;
      }

      case 'uri': {
        const tokenId = args[1];
        if (tokenId === undefined) {
          throw new Error('Usage: npm run cli uri <tokenId>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const ledger = await requireLedger(providers, getAddressArg(args));
        printToken(describeToken(ledger, BigInt(tokenId)));
        return;
      }

      case 'name': {
        const tokenId = args[1];
        if (tokenId === undefined) {
          throw new Error('Usage: npm run cli name <tokenId>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const ledger = await requireLedger(providers, getAddressArg(args));
        printToken(describeToken(ledger, BigInt(tokenId)));
        return;
      }

      case 'balance': {
        const owner = args[1];
        if (!owner) {
          throw new Error('Usage: npm run cli balance <owner>');
        }
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const ledger = await requireLedger(providers, getAddressArg(args));
        console.log(`\n  Balance of ${owner}: ${balanceOf(providers, ledger, owner)} tokens\n`);
        return;
      }

      case 'status': {
        const seed = loadSeed();
        const providers = await getProviders(config, seed);
        const address = getAddressArg(args);
        const ledger = await requireLedger(providers, address);
        console.log(`
${DIV}
  NftMinter status
${DIV}
  Contract: ${address}
  Tokens minted: ${mintedTokenCount(ledger)}
${DIV}
`);
        return;
      }

      default:
        printUsage();
    }
  } catch (err) {
    console.error(`\n  ✗ ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
};

const loadContract = async (
  providers: NftMinterProviders,
  address: string,
): Promise<DeployedNftMinterContract> => joinContract(providers, address);

const requireLedger = async (providers: NftMinterProviders, address: string) => {
  const ledger = await getLedgerState(providers, address as Parameters<typeof getLedgerState>[1]);
  if (!ledger) {
    throw new Error(`No contract state found at ${address}.`);
  }
  return ledger;
};

void main();
