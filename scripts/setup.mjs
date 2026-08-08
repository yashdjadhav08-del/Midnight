/**
 * One-shot project setup: installs dependencies and compiles the contract.
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();

if (!existsSync(path.join(root, 'node_modules'))) {
  console.log('[setup] installing npm dependencies...');
  execSync('npm install', { stdio: 'inherit', cwd: root });
} else {
  console.log('[setup] node_modules already present, skipping npm install');
}

execSync('npm run compact', { stdio: 'inherit', cwd: root });
console.log('[setup] done. Run `npm test` for simulator tests or `npm run network` for a local deploy.');
