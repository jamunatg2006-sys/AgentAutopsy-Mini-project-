/**
 * API Service Client
 * Uses live FastAPI backend by default; set VITE_USE_MOCKS=true for offline demo mode.
 */

export const USE_MOCKS =
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  import.meta.env.VITE_USE_MOCKS === 'true';

export const API_BASE_URL =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    import.meta.env.VITE_API_BASE_URL) ||
  'http://localhost:8000/api';

export const HEALTH_URL = API_BASE_URL.replace(/\/api\/?$/, '') + '/health';

export interface HealthStatus {
  status: string;
  version: string;
  storage: 'memory' | 'mongodb';
}

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API Error [${response.status}]: ${errorText}`);
  }

  return response.json();
}

export async function fetchHealth(): Promise<HealthStatus> {
  if (USE_MOCKS) {
    return { status: 'ok', version: '1.0.0', storage: 'memory' };
  }
  const res = await fetch(HEALTH_URL);
  if (!res.ok) {
    throw new Error(`Health check failed [${res.status}]`);
  }
  return res.json();
}
