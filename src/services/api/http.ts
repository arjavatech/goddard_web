import { apiBaseUrl, isDev } from '../../config/env';
import { SESSION_CONFIG, isRetryableStatus } from '../../config/session';
import type { HttpRequest, HttpResponse } from './types';
import { fetchWithTokenRefresh } from '../auth/apiInterceptor';

type FetchOptions = {
  authToken?: string | null;
  retryCount?: number;
};

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function httpFetch<T>(req: HttpRequest, opts: FetchOptions = {}): Promise<HttpResponse<T>> {
  const { authToken, retryCount = 0 } = opts;
  const url = req.url.startsWith('http') ? req.url : `${apiBaseUrl}${req.url}`;
  const isFormData = req.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(req.headers ?? {})
  };

  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const start = isDev ? performance.now() : 0;
  let res: Response;
  let data: unknown;

  try {
    res = await fetchWithTokenRefresh(url, {
      method: req.method,
      headers,
      body: isFormData ? (req.body as FormData) : (req.body ? JSON.stringify(req.body) : undefined),
      cache: req.cache
    });

    const contentType = res.headers.get('content-type') || '';
    if (res.status === 204) {
      data = null;
    } else {
      data = (contentType.includes('application/json') ? await res.json() : await res.text()) as unknown;
    }
  } catch (fetchError) {
    // Network error - retry if we haven't exceeded max retries
    if (retryCount < SESSION_CONFIG.MAX_RETRIES) {
      await delay(SESSION_CONFIG.RETRY_DELAY * (retryCount + 1));
      return httpFetch(req, { ...opts, retryCount: retryCount + 1 });
    }
    throw new Error(`Network error: ${fetchError instanceof Error ? fetchError.message : 'Unknown error'}`);
  }

  if (isDev) {
    const ms = Math.round(performance.now() - start);
    console.debug(`[HTTP] ${req.method} ${url} -> ${res.status} (${ms}ms)`, data);
  }

  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    let errorCode: string | undefined;

    if (typeof data === 'string') {
      message = data;
    } else if (data && typeof data === 'object') {
      const errorData = data as Record<string, unknown>;
      errorCode = errorData.code as string | undefined;
      const errorString = (errorData.error || errorData.message || errorData.detail) as string;
      message = errorString || message;
    }

    // Don't retry on email bounce errors (502 with EXTERNAL_SERVICE_ERROR code)
    const isEmailBounceError = res.status === 502 && errorCode === 'EXTERNAL_SERVICE_ERROR';
    
    // Retry on retryable errors (but not email bounce errors)
    if (!isEmailBounceError && isRetryableStatus(res.status) && retryCount < SESSION_CONFIG.MAX_RETRIES) {
      await delay(SESSION_CONFIG.RETRY_DELAY * (retryCount + 1));
      return httpFetch(req, { ...opts, retryCount: retryCount + 1 });
    }

    // Auto-logout disabled: session errors are surfaced as thrown errors only.

    const error = new Error(message);
    (error as any).status = res.status;
    (error as any).response = data;
    (error as any).code = errorCode;
    throw error;
  }

  return {
    status: res.status,
    ok: res.ok,
    data: data as T,
    headers: res.headers
  };
}
