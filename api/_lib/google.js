// Talking to Firebase from a Vercel function without firebase-admin (no dependencies on purpose): sign a service account
// JWT with node:crypto, trade it for an access token, call the Realtime Database REST API with it, and check a phone's
// ID token with Identity Toolkit. The key lives only in the FIREBASE_SERVICE_ACCOUNT env var.
import { createSign } from 'node:crypto'

const b64url = v => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')

/** The service account from the env var, or null when it isn't set (or isn't the JSON it should be). */
export function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!raw) return null
  try {
    const key = JSON.parse(raw)
    return key.client_email && key.private_key ? key : null
  } catch {
    return null
  }
}

let cached = null // { token, exp } — reused while the function instance stays warm

export async function accessToken(account) {
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.exp - 60 > now) return cached.token
  const claims = {
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }
  const unsigned = `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url(claims)}`
  const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  })
  if (!res.ok) throw new Error(`token exchange failed (${res.status})`)
  const body = await res.json()
  cached = { token: body.access_token, exp: now + (body.expires_in ?? 3600) }
  return cached.token
}

/** The uid behind a phone's Firebase ID token, or null when it isn't a valid, current token for this project. */
export async function verifyIdToken(idToken, apiKey) {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 4096 || !apiKey) return null
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  })
  if (!res.ok) return null
  const body = await res.json()
  const uid = body?.users?.[0]?.localId
  return typeof uid === 'string' && uid ? uid : null
}

/** A small client for the database REST API, as the service account. `path` has no leading slash. */
export function database(dbUrl, token) {
  const base = dbUrl.replace(/\/$/, '')
  const headers = { Authorization: `Bearer ${token}` }
  return {
    async get(path) {
      const res = await fetch(`${base}/${path}.json`, { headers })
      if (!res.ok) throw new Error(`read ${path} failed (${res.status})`)
      return res.json()
    },
    /** One atomic multi-path write: `{ 'a/b': value, 'c': null }`. */
    async patch(updates) {
      const res = await fetch(`${base}/.json`, { method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(updates) })
      if (!res.ok) throw new Error(`write failed (${res.status})`)
    },
  }
}
