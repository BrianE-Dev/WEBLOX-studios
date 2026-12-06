type ApiResponse<T> = T & { error?: string };

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => ({})) as ApiResponse<T>;
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

export const authRequest = <T,>(path: string, options: RequestInit = {}) => apiRequest<T>(`/api/auth${path}`, options);
