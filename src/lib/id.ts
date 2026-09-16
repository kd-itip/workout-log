/** Random id; falls back when crypto.randomUUID is unavailable (non-HTTPS dev hosts). */
export function uid(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
