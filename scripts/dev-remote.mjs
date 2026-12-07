#!/usr/bin/env node
import { spawn } from 'node:child_process';

const target = (process.env.VITE_API_PROXY_TARGET || 'https://value-prism.yunyun.page').trim();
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

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
