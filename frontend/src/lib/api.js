const BASE = 'http://localhost:8000'

async function req(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } }
  if (body !== undefined) opts.body = JSON.stringify(body)
  const res = await fetch(`${BASE}${path}`, opts)
  if (!res.ok) throw new Error(`API ${method} ${path} → ${res.status}`)
  if (method === 'DELETE') return null
  return res.json()
}

export const api = {
  get:    (path)       => req('GET',    path),
  post:   (path, data) => req('POST',   path, data),
  put:    (path, data) => req('PUT',    path, data),
  delete: (path)       => req('DELETE', path),
}
