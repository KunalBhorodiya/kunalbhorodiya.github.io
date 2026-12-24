import { createHash } from 'node:crypto'

export function revision(rows) {
  const versions = rows.map(({ slug, updated_at }) => [slug, updated_at])
  return createHash('sha256').update(JSON.stringify(versions)).digest('hex')
}

// Check the public collection before installing dependencies on scheduled runs.
if (import.meta.main) {
  const endpoint = new URL('/rest/v1/projects', process.env.PUBLIC_SUPABASE_URL)
  endpoint.search = 'select=slug,updated_at&published=eq.true&order=slug.asc'
  const [db, site] = await Promise.all([
    fetch(endpoint, {
      headers: { apikey: process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(15000),
    }),
    fetch('https://' + process.env.GITHUB_REPOSITORY_OWNER + '.github.io/cms-revision.txt', {
      signal: AbortSignal.timeout(15000),
    }),
  ])
  if (!db.ok || !site.ok || revision(await db.json()) !== (await site.text()).trim()) {
    process.exitCode = 1
  }
}
