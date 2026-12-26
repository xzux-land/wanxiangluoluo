export async function api(path, method = 'GET', body, key = crypto.randomUUID()) {
  const binary = body instanceof Blob
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    headers:
      method === 'GET'
        ? {}
        : { 'Content-Type': binary ? body.type : 'application/json', 'Idempotency-Key': key },
    body: binary ? body : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || '连接失败，请稍后再试')
  return data
}
