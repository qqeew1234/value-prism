#!/usr/bin/env node
import { spawn } from 'node:child_process';

const target = (process.env.VITE_API_PROXY_TARGET || 'https://valueprism.yunyun.page').trim();
console.log(`[dev:remote] Proxying /api/* -> ${target}`);

const extraArgs = process.argv.slice(2);
const child = spawn('npx', ['vite', ...extraArgs], {
  stdio: 'inherit',
  shell: true,
  env: {
    ...process.env,
    VITE_API_PROXY_TARGET: target,
  },
});

child.on('error', (err) => {
  console.error(`[dev:remote] Failed to start Vite: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  // A signal-terminated child (e.g. Ctrl+C forwarded by the shell) is not a success.
  process.exit(signal ? 1 : (code ?? 0));
});
