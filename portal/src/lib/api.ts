let csrfTokenMemory = '';

export function setCsrfToken(token: string) {
  csrfTokenMemory = token;
}

export function getCsrfToken(): string {
  return csrfTokenMemory;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.json !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrfTokenMemory && options.method && !['GET', 'HEAD'].includes(options.method.toUpperCase())) {
    headers.set('X-CSRF-Token', csrfTokenMemory);
  }

  const res = await fetch(`/portal/api${path}`, {
    ...options,
    credentials: 'same-origin',
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body
  });

  const data: any = await res.json().catch(() => ({ ok: false, error: 'Sunucu yanıtı okunamadı.' }));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `İşlem başarısız (${res.status})`);
  }
  return data as T;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}
