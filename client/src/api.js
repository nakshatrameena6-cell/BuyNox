export class ApiError extends Error {
  constructor(status, message, fields = null) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export async function api(path, options = {}) {
  const { body, headers, skipUnauthorizedHandler, ...rest } = options;
  const init = {
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    ...rest
  };

  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const res = await fetch(path, init);
  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    if (res.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(
      res.status,
      data?.error || `Request failed (${res.status})`,
      data?.fields || null
    );
  }

  return data;
}

export function formatPrice(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}
