import { copyFileSync, cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const managed = join(root, '..', 'managed', 'nft-minter');
const contractSrc = join(managed, 'contract');
const contractDst = join(root, 'compiled', 'contract');
const assetsSrc = join(managed, 'keys');
const zkirSrc = join(managed, 'zkir');
const assetsDst = join(root, 'public', 'compiled');

console.log('Syncing compiled NftMinter artifacts into the frontend…');

mkdirSync(contractDst, { recursive: true });
mkdirSync(join(assetsDst, 'keys'), { recursive: true });
mkdirSync(join(assetsDst, 'zkir'), { recursive: true });

rmSync(join(assetsDst, 'keys'), { recursive: true, force: true });
rmSync(join(assetsDst, 'zkir'), { recursive: true, force: true });

for (const f of ['index.js', 'index.d.ts', 'index.js.map']) {
  copyFileSync(join(contractSrc, f), join(contractDst, f));
}
cpSync(assetsSrc, join(assetsDst, 'keys'), { recursive: true });
cpSync(zkirSrc, join(assetsDst, 'zkir'), { recursive: true });

console.log('Synced contract, proving keys, and ZKIR into compiled/.');
