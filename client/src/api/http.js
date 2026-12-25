import { lastError } from '../utils/lastError.js';
import { connection } from './connection.js';

export class ApiError extends Error {
  /** `id`: what the server's log calls an unexpected error, for whoever writes about it. */
  constructor(message, status, details, id = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.id = id;
  }
}

const unauthorizedListeners = new Set();

/** Calls `listener` whenever the server says nobody is signed in (401). Returns a function that stops it. */
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

/**
 * How long to wait for an answer: a computer that is asleep doesn't refuse, it says nothing. Uploads take as long as they
 * take, and so does what is asked with `patient` (work on the server that is known to be long).
 */
const WAIT_MS = 20_000;

const noConnection = () => {
  connection.report(false);
  return new ApiError('אין חיבור לשרת, בדקו את החיבור ונסו שוב', 0);
};
/** Something on the way answered that the server is down (the server's own errors say what happened, in JSON). */
const isDown = (response, data) => [502, 503, 504].includes(response.status) && !data?.error;

async function request(method, path, body, { patient = false } = {}) {
  // FormData (file uploads) is sent as multipart; the browser sets its Content-Type with the boundary.
  const isForm = body instanceof FormData;
  const waiting = new AbortController();
  // Until the answer begins. A long one may then take its time, on a slow line
  const timer = !isForm && !patient && setTimeout(() => waiting.abort(), WAIT_MS);
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
      signal: waiting.signal,
    });
  } catch {
    throw noConnection();
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) unauthorizedListeners.forEach((listener) => listener());
  const data = response.status === 204 ? null : await response.json().catch(() => undefined);
  // Cut off in the middle, or not from the server at all
  if (isDown(response, data) || (response.ok && data === undefined)) throw noConnection();
  // An answer the offline worker kept from before (public/sw.js) means the server wasn't reached
  connection.report(response.headers.get('X-Zugi-Kept') !== '1');

  if (!response.ok) {
    const { message = 'משהו השתבש, נסו שוב', details, id } = data?.error ?? {};
    if (id) lastError.remember(id);
    throw new ApiError(message, response.status, details, id);
  }
  return data;
}

export const http = {
  get: (path) => request('GET', path),
  post: (path, body, options) => request('POST', path, body, options),
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body, options) => request('PUT', path, body, options),
  delete: (path, body) => request('DELETE', path, body),
};
