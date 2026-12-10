export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3200'
).replace(/\/$/, '');

export function mediaUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}
