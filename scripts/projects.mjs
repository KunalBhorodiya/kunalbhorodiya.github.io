import { cp, readdir, readFile, mkdir, writeFile, rm } from 'node:fs/promises'
import { revision } from './unchanged.mjs'
import { parse, stringify } from 'yaml'
import { createClient } from '@supabase/supabase-js'

const source = 'src/content/projects/'
if (process.argv.includes('--seed')) {
  const rows = []
  for (const file of (await readdir(source)).filter(file => file.endsWith('.md'))) {
    const markdown = (await readFile(source + file, 'utf8')).replaceAll('\r\n','\n')
    const [,front,body] = markdown.split(/^---\s*$/m)
    if (!front || !body) throw Error('Missing project content in ' + file)
    const doc = { ...parse(front), body: body.trim() }
    const quote = value => "'" + value.replaceAll("'","''") + "'"
    rows.push('(' + quote(doc.slug) + ',' + quote(JSON.stringify(doc)) + '::jsonb,true)')
  }
  console.log("insert into public.projects(slug,document,published) values\n"+rows.join(',\n')+"\non conflict(slug) do nothing;")
} else if (process.env.PORTFOLIO_CMS === 'true') {
  await prepare()
}

async function prepare() {
  const key = process.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!key?.startsWith('sb_publishable_')) throw Error('Configure the publishable key')
  const client = createClient(process.env.PUBLIC_SUPABASE_URL,key,{auth:{persistSession:false}})
  const request = client.from('projects').select('document,slug,updated_at').eq('published',true).order('slug')
  const {data,error,status} = await request.abortSignal(AbortSignal.timeout(15000))
  if (error && status!==0 && status!==429 && status<500) throw error
  if (data && data.length>=1000) throw Error('Check the PostgREST row limit before publishing')
  await rm('public/cms-revision.txt',{force:true})
  const dir = '.portfolio-content/'
  await rm(dir,{recursive:true,force:true})
  await mkdir(dir)
  await mkdir('public/media',{recursive:true})
  for (const file of await readdir('public/media')) {
    if (/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(file)) await rm('public/media/'+file)
  }
  if (error) {
    // Never merge stale CMS documents, unpublished projects or media into the fallback.
    console.warn('Supabase unavailable. Using the checked-in Markdown collection.')
    await cp(source,dir,{recursive:true})
    return
  }
  for (const {document:doc} of data) {
    if (!/^[a-z0-9-]+$/.test(doc.slug)) throw Error('Invalid project slug')
    for (const image of [doc.thumbnail,...(doc.screenshots || [])]) {
      if (!image?.src.startsWith('/media/')) continue
      const file=image.src.slice(7)
      if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(file)) throw Error('Invalid image path')
      const {data:blob,error} = await client.storage.from('portfolio').download(file)
      if (error) throw error
      await writeFile('public/media/'+file,new Uint8Array(await blob.arrayBuffer()))
    }
    // Keep database text in frontmatter. Astro escapes it in the template.
    await writeFile(dir+doc.slug+'.md','---\n'+stringify(doc,{blockQuote:false})+'---\n')
  }
  if (!data.length) await writeFile(dir+'empty.txt','')
  await writeFile('public/cms-revision.txt',revision(data))
  console.log('Published projects fetched:',data.length)
}
