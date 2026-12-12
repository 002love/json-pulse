export const SITE_URL = 'https://json-pulse.dentry.rocks';
export const GITHUB_URL = 'https://github.com/002love/json-pulse';
export const NPM_URL = 'https://www.npmjs.com/package/json-pulse';
export const DENTRY_URL = 'https://dentry.rocks';
export const REGISTRY_URL = `${SITE_URL}/r/json-pulse.json`;

export type PackageManager = 'npm' | 'pnpm' | 'shadcn';

export const INSTALL_COMMANDS: Record<PackageManager, string> = {
  npm: 'npm install json-pulse',
  pnpm: 'pnpm add json-pulse',
  shadcn: `npx shadcn@latest add ${REGISTRY_URL}`,
};

export const HERO_BADGES = [
  '10.7 KB gzip',
  '0 runtime deps',
  'React 19',
  'Byte-by-byte fuzz verified',
] as const;

export const KEYBOARD_HINTS = [
  { keys: '↑↓', label: 'Navigate' },
  { keys: '←→', label: 'Fold' },
  { keys: '/', label: 'Search' },
  { keys: 'c', label: 'Copy value' },
  { keys: 'p', label: 'Copy JSONPath' },
  { keys: 'Esc', label: 'Clear' },
] as const;
