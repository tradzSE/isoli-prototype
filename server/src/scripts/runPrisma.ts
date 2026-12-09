import path from 'node:path';
import { spawnSync } from 'node:child_process';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const args = process.argv.slice(2);
const prismaBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const result = spawnSync(prismaBin, ['prisma', ...args], {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
