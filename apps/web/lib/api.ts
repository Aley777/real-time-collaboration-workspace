const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export function getToken() { if (typeof window === 'undefined') return ''; return localStorage.getItem('token') || ''; }
export async function api(path: string, options: RequestInit = {}) {
  const token = getToken();
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}
