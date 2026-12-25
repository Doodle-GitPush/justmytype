import { readFile } from 'node:fs/promises';
import { recommendPairs, agentHandoff } from '../src/lib/recommendations.mjs';
try {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('node scripts/recommend-fonts.mjs [--brief "Premium fashion website"] [--project website|product|editorial|brand] [--mood any|editorial|tech|playful|luxury|retro] [--language latin] [--limit 3] [--lockedHeading "Inter"] [--lockedBody "Lora"]');
  } else {
    const allowed = new Set(['brief', 'project', 'mood', 'language', 'limit', 'lockedHeading', 'lockedBody']);
    const options = {};
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, '');
      if (!args[i].startsWith('--') || !allowed.has(key) || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Invalid argument: ${args[i]}`);
      options[key] = args[i + 1];
    }
    const metadata = JSON.parse(await readFile(new URL('../public/font-metadata.json', import.meta.url), 'utf8'));
    const character = JSON.parse(await readFile(new URL('../public/font-character.json', import.meta.url), 'utf8'));
    const pairs = recommendPairs(metadata, { ...options, character }).map(agentHandoff);
    console.log(JSON.stringify({ schemaVersion: 1, pairs, warnings: pairs.length ? [] : ['No pair satisfies these requirements. Relax a constraint.'] }, null, 2));
    if (!pairs.length) process.exitCode = 2;
  }
} catch (error) {
  console.error(JSON.stringify({ error: error.message }));
  process.exitCode = 1;
}
