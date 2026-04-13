import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { runBrowserSmokeCheck } from './browser-smoke/scenario.mjs';

const __filename = fileURLToPath(import.meta.url);
const executedDirectly = process.argv[1]
  ? process.argv[1] === __filename
  : false;

export { runBrowserSmokeCheck };

if (executedDirectly) {
  runBrowserSmokeCheck().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
