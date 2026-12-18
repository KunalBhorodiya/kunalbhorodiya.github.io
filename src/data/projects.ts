import { getCollection } from 'astro:content';

export async function getProjects() {
  const entries = await getCollection('projects');
  const slugs = new Set<string>();
  for (const { data } of entries) {
    if (slugs.has(data.slug)) throw new Error('Duplicate project slug: ' + data.slug);
    slugs.add(data.slug);
  }
  return entries.sort((a, b) => a.data.order - b.data.order || a.data.slug.localeCompare(b.data.slug));
}

export const projectNumber = (order: number) => String(order).padStart(2, '0');

export function asset(path: string) {
  if (/^(https?:\/\/|mailto:)/i.test(path)) return path;
  return import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}
