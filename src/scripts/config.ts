const url = import.meta.env.PUBLIC_SUPABASE_URL
const key = import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const backend = url && key?.startsWith('sb_publishable_') ? { url, key } : null
export const authKey = 'portfolio-admin'

export async function submit(payload: object) {
  if (!backend) throw Error('Service unavailable')
  const response = await fetch(backend.url + '/functions/v1/portfolio', {
    method: 'POST', keepalive: true,
    headers: { apikey: backend.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw Error(response.status === 429
    ? 'Please try again later or use the email link.'
    : 'Unable to send. Please try again or use the email link.')
}
