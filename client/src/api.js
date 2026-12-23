export async function request(path, { token, method = 'GET', body, signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  const multipart = body instanceof FormData;
  if (body && !multipart) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch('/api/v1' + path, {
      method, headers, signal, body: multipart ? body : JSON.stringify(body)
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Connection lost. Refresh inventory before retrying a change.');
  }
  if (response.status === 204) return null;
  if (response.ok && response.headers.get('content-type') === 'image/webp') return response.blob();
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'Cannot reach the inventory API. Check that it is running.');
    error.status = response.status;
    throw error;
  }
  return data;
}
