#!/usr/bin/env node
/* Keep the verifier format and normalisation in sync with access.js. */
'use strict';
const fs = require('node:fs');
const { pbkdf2Sync, randomBytes } = require('node:crypto');
const { Writable } = require('node:stream');
const readline = require('node:readline/promises');

function createVerifier(input) {
  const code = input.trim().toUpperCase();
  if (!code) throw new Error('An access code is required.');
  const salt = randomBytes(16);
  const iterations = 300000;
  const hash = pbkdf2Sync(code, salt, iterations, 32, 'sha256');
  return { kdf: 'PBKDF2-SHA256', iterations, salt: salt.toString('base64'), hash: hash.toString('base64') };
}

async function askCode() {
  if (process.env.ACCESS_CODE) return process.env.ACCESS_CODE;
  if (!process.stdin.isTTY) throw new Error('Use an interactive terminal or set ACCESS_CODE.');
  // Keep terminal input hidden, including while editing or pasting the code.
  const silent = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const rl = readline.createInterface({ input: process.stdin, output: silent, terminal: true });
  try {
    process.stderr.write('New access code (hidden): ');
    const code = await rl.question('');
    process.stderr.write('\nRepeat the code: ');
    const confirmation = await rl.question('');
    if (code !== confirmation) throw new Error('The codes did not match.');
    return code;
  } finally {
    rl.close();
    process.stderr.write('\n');
  }
}

async function main() {
  const verifier = createVerifier(await askCode());
  fs.writeFileSync('access-verifier.json', JSON.stringify(verifier) + '\n');
  console.log('Wrote access-verifier.json. Rebuild and deploy to update the site.');
}

module.exports = { createVerifier };
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
