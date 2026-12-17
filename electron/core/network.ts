export function endpoint(base: string, path: string) {
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Use an http(s) API URL without embedded credentials.');
  url.pathname = url.pathname.replace(/\/$/, '') + '/' + path;
  return url.toString();
}
export function publicUrl(value: string) {
  const u = new URL(value);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
    throw new Error('Only http(s) URLs are allowed.');
  return u.toString();
}
export async function fetchJson(url: string, init: RequestInit = {}, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(60000);
  const response = await fetch(url, {
    ...init,
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `API ${response.status}: ${body.slice(0, 700).replace(/Bearer\s+\S+/g, 'Bearer [redacted]')}`,
    );
  }
  return response.json();
}
