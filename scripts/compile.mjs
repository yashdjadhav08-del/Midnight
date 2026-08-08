/**
 * Compiles contracts/NftMinter.compact into managed/nft-minter using the
 * midnight-compactc Docker image. Requires Docker to be running.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const source = 'contracts/NftMinter.compact';
const output = 'managed/nft-minter';
const image = 'midnight-compactc:0.31.1';

if (!existsSync(path.join(root, source))) {
  console.error(`[compact] source not found: ${source} (run from the project root)`);
  process.exit(1);
}

try {
  execFileSync('docker', ['run', '--rm', '-v', `${root}:/work`, '-w', '/work', image, source, output], {
    stdio: 'inherit',
  });
} catch (error) {
  console.error('[compact] compilation failed:', error.message);
  process.exit(1);
}

console.log(`[compact] compiled ${source} -> ${output}`);
