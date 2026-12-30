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

/**
 * `asking401`: the call asks whether the session is still there, so a 401 answers it and is no news of a session that
 * ended (onUnauthorized isn't called).
 */
async function request(method, path, body, { patient = false, asking401 = false } = {}) {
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

  const data = response.status === 204 ? null : await response.json().catch(() => undefined);
  return settle(response, data, { isKept: response.headers.get('X-Zugi-Kept') === '1', asking401 });
}

/** What the caller gets for an answer ({ status, ok }) whose body was `data` (undefined: not readable). */
function settle(response, data, { isKept = false, asking401 = false } = {}) {
  if (response.status === 401 && !asking401) unauthorizedListeners.forEach((listener) => listener());
  // Cut off in the middle, or not from the server at all
  if (isDown(response, data) || (response.ok && data === undefined)) throw noConnection();
  // An answer the offline worker kept from before (public/sw.js) means the server wasn't reached
  connection.report(!isKept);

  if (!response.ok) {
    const { message = 'משהו השתבש, נסו שוב', details, id } = data?.error ?? {};
    if (id) lastError.remember(id);
    throw new ApiError(message, response.status, details, id);
  }
  return data;
}

function readJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Sends a large `form` (FormData), telling how much of it is out: `onProgress(part)`, from 0 to 1. Only XMLHttpRequest
 * tells that, not fetch. `signal` stops it, and then nobody is told anything about the connection.
 */
function upload(path, form, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', `/api${path}`);
    request.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    request.onerror = () => reject(noConnection());
    request.onabort = () => reject(new ApiError('ההעלאה בוטלה', 0));
    request.onload = () => {
      const { status, responseText } = request;
      try {
        resolve(settle({ status, ok: status >= 200 && status < 300 }, readJson(responseText)));
      } catch (error) {
        reject(error);
      }
    };
    signal?.addEventListener('abort', () => request.abort());
    request.send(form);
  });
}

export const http = {
  get: (path, options) => request('GET', path, null, options),
  post: (path, body, options) => request('POST', path, body, options),
  upload,
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body, options) => request('PUT', path, body, options),
  delete: (path, body) => request('DELETE', path, body),
};
