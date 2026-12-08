import { mkdirSync, writeFileSync } from 'node:fs';
import { renderTokensCss } from '../src/css.ts';

mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/tokens.css', import.meta.url), renderTokensCss());
