/**
 * Compiles contracts/NftMinter.compact into managed/nft-minter using the
 * midnight-compactc Docker image. Requires Docker to be running.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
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

const listArtifacts = (dir) => {
  const full = path.join(root, output, dir);
  if (!existsSync(full)) return [];
  return readdirSync(full).filter((f) => !f.startsWith('.'));
};

const circuits = new Set(
  [...listArtifacts('keys').map((f) => f.split('.').slice(0, -1).join('.')), ...listArtifacts('zkir')].filter(
    (f) => f.endsWith('.zkir'),
  ),
);

console.log(`[compact] compiled ${source} -> ${output}`);
console.log(`[compact] ${circuits.size} circuits generated:`);
for (const circuit of [...circuits].sort()) {
  const name = circuit.replace(/\.zkir$/, '');
  console.log(`  - ${name}`);
  for (const entry of listArtifacts('keys').filter((f) => f.startsWith(`${name}.`))) {
    console.log(`      keys/${entry}`);
  }
  for (const entry of listArtifacts('zkir').filter((f) => f.startsWith(`${name}.`))) {
    console.log(`      zkir/${entry}`);
  }
}
console.log(`  - contract/index.js (compiled Typescript contract)`);
