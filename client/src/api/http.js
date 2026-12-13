import { connection } from './connection.js';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const unauthorizedListeners = new Set();

/** Calls `listener` whenever the server says nobody is signed in (401). Returns a function that stops it. */
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

async function request(method, path, body) {
  // FormData (file uploads) is sent as multipart; the browser sets its Content-Type with the boundary.
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    connection.report(false);
    throw new ApiError('אין חיבור לשרת, בדקו את החיבור ונסו שוב', 0);
  }

  connection.report(true);
  if (response.status === 401) unauthorizedListeners.forEach((listener) => listener());

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error?.message || 'משהו השתבש, נסו שוב', response.status, data?.error?.details);
  }
  return data;
}

export const http = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};
