// Propagates the root release version to the extension, web app and Android build.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+/.test(version ?? '')) {
  console.error('Usage: node scripts/sync-version.mjs <semver>');
  process.exit(1);
}

for (const file of ['apps/extension/package.json', 'apps/web/package.json']) {
  if (!existsSync(file)) continue;
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  pkg.version = version;
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

const gradle = 'apps/web/android/app/build.gradle';
if (existsSync(gradle)) {
  const [major, minor, patch] = version.split(/[.+-]/).map(Number);
  const code = major * 1_000_000 + minor * 1_000 + patch;
  const next = readFileSync(gradle, 'utf8')
    .replace(/versionCode\s+\d+/, `versionCode ${code}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  writeFileSync(gradle, next);
}
