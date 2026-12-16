export function ext() {
  return globalThis.browser ?? globalThis.chrome;
}
