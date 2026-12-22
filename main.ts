// Lantern Quality Momentum entrypoint for predicted-stocks-race-01.
// The grader sandbox has no network and no secrets, so this file only
// publishes the signed bind receipt; live paper trading runs externally
// through node/bot.mjs in buy, trim and flatten phases.

import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const botDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const receiptSource = join(botDir, 'PREDICTED.json');
const receiptTarget = join(outputDir, 'PREDICTED.json');

if (!existsSync(receiptSource)) {
  console.error('bind receipt missing at ' + receiptSource);
  process.exit(1);
}
mkdirSync(outputDir, { recursive: true });
copyFileSync(receiptSource, receiptTarget);
console.log('lantern-quality-momentum receipt ready: ' + receiptTarget);
