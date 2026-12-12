const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export const ROOT_PATH = '$';

export function formatObjectChildPath(parentPath: string, key: string): string {
  if (IDENTIFIER_RE.test(key)) {
    return `${parentPath}.${key}`;
  }
  return `${parentPath}[${JSON.stringify(key)}]`;
}

export function formatArrayChildPath(parentPath: string, index: number): string {
  return `${parentPath}[${index}]`;
}

export function formatChildPath(parentPath: string, key: string | number): string {
  return typeof key === 'number'
    ? formatArrayChildPath(parentPath, key)
    : formatObjectChildPath(parentPath, key);
}

export function formatPendingKeyPath(parentPath: string): string {
  return `${parentPath}.__jp_pending_key__`;
}
