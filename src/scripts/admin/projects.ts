import { categories } from '../../data/portfolio'
import { db, actions, el, button, group, label, checkbox, select, section, toast, problem } from './ui'

interface Picture {src:string,alt:string,width:number,height:number}
interface Project {
  title:string
  slug:string
  description:string
  body:string
  order:number
  categories:string[]
  technologies:string[]
  featured?:boolean
  classification?:string
  thumbnail?:Picture
  screenshots?:Picture[]
  video?:{youtubeId?:string,src?:string,captions?:string}
  [key:string]:unknown
}
interface Entry {slug:string,document:Project,updated_at:string,published:boolean}
const bucket=db?.storage.from('portfolio')
const optional=['role','company','duration','status','platform','engine','githubUrl','demoUrl','downloadUrl']
const longFields=['technicalImplementation','architecture','challenges','optimization']
const lists=['technologies','responsibilities','features']
const titles:Record<string,string>={
  title:'Title',slug:'URL slug',order:'Display order',description:'Short description',body:'Overview · plain text or [label](https://…)',
  role:'Role',company:'Company',duration:'Duration',status:'Status',platform:'Platform',engine:'Engine and version',
  githubUrl:'GitHub URL',demoUrl:'Live demo URL',downloadUrl:'Build URL',technologies:'Technologies',
  responsibilities:'My responsibilities',features:'Features',technicalImplementation:'Technical implementation',
  architecture:'Architecture',challenges:'Challenges and solutions',optimization:'Optimization',
}

export async function deploy() {
  const {error,response}=await db.functions.invoke('portfolio',{body:{deploy:true}})
  if(response?.status===503) return toast('GitHub Actions checks for published changes twice an hour.')
  if(error) throw Error('Build request failed. Check the dispatch secret and retry in Settings.')
  toast('Build requested. Check the Pages workflow for completion.')
}

async function afterSave(rebuild:boolean,refresh:()=>Promise<void>) {
  await refresh()
  if(!rebuild) return toast('Draft saved.')
  try {await deploy()} catch (error) {toast('Database saved. '+problem(error))}
}

async function update(entry:Entry,values:Partial<Entry>) {
  const {error}=await db.from('projects').update(values).eq('slug',entry.slug).eq('updated_at',entry.updated_at).select('slug').single()
  if(error) throw Error('Update failed. Refresh to check for edits in another tab. '+error.message)
}

async function upload(file:File,alt:string):Promise<Picture> {
  const extension:Record<string,string>={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}
  if(!extension[file.type] || file.size>5242880) throw Error('Use JPG, PNG or WebP up to 5 MB.')
  const image=await createImageBitmap(file)
  const path=crypto.randomUUID()+'.'+extension[file.type]
  const picture={src:'/media/'+path,alt,width:image.width,height:image.height}
  image.close()
  const {error}=await bucket.upload(path,file)
  if(error) throw error
  return picture
}

function mediaEditor(doc:Project) {
  const preview=group('fields')
  const photos=[doc.thumbnail,...(doc.screenshots||[])]
  const edits=photos.map((photo,index)=>{
    if(!photo) return
    const alt=el('input')
    alt.value=photo.alt
    const remove=checkbox('Remove on save',false)
    const image=el('img')
    image.alt=photo.alt
    image.width=photo.width
    image.height=photo.height
    image.style.maxHeight='10rem'
    image.style.objectFit='contain'
    if(photo.src.startsWith('/media/')) {
      void bucket.createSignedUrl(photo.src.slice(7),900).then(({data})=>{if(data) image.src=data.signedUrl})
    } else if(photo.src.startsWith('/images/')) image.src=import.meta.env.BASE_URL.replace(/\/$/,'')+photo.src
    preview.append(group('stack',image,label(index?'Screenshot '+index+' alt text':'Thumbnail alt text',alt),remove.node))
    return ()=>remove.field.checked?undefined:{...photo,alt:alt.value.trim()||photo.alt}
  })
  const thumbnail=el('input')
  thumbnail.type='file'
  thumbnail.accept='image/jpeg,image/png,image/webp'
  const screenshots=el('input')
  screenshots.type='file'
  screenshots.accept=thumbnail.accept
  screenshots.multiple=true
  const thumbnailAlt=el('input')
  const descriptions=el('textarea')
  const node=section('Project images',preview,el('small','JPG, PNG or WebP · 5 MB per image'),
    group('fields',label('Replace thumbnail',thumbnail),label('New thumbnail description',thumbnailAlt),
      label('Add screenshots',screenshots),label('Screenshot descriptions · one per file',descriptions)))
  async function save(next:Project){
    const extra=[...(screenshots.files||[])]
    const lines=descriptions.value.split('\n').map(s=>s.trim()).filter(Boolean)
    const file=thumbnail.files?.[0]
    if(file && !thumbnailAlt.value.trim()) throw Error('Describe your new thumbnail.')
    if(extra.length!==lines.length) throw Error('Add one description for each new screenshot.')
    const thumb=file ? await upload(file,thumbnailAlt.value.trim()) : edits[0]?.()
    if(thumb) next.thumbnail=thumb
    else delete next.thumbnail
    next.screenshots=edits.slice(1).map(fn=>fn?.()).filter((item):item is Picture=>!!item)
    for(const [i,image] of extra.entries()) next.screenshots.push(await upload(image,lines[i]))
  }
  return {node,save}
}

function editor(panel:HTMLElement,refresh:()=>Promise<void>,doc:Project,entry?:Entry) {
  const form=el('form','','stack')
  const fields=group('fields')
  function field(key:string,value:string,rows=0) {
    const control=rows ? el('textarea') : el('input')
    if(control instanceof HTMLTextAreaElement) control.rows=rows
    control.value=value
    control.name=key
    control.required=['title','slug','description','order'].includes(key)
    const wrapper=label(titles[key]||key,control)
    if(rows>=4) wrapper.className='wide'
    fields.append(wrapper)
    return control
  }
  field('title',doc.title)
  const slug=field('slug',doc.slug) as HTMLInputElement
  slug.pattern='[a-z0-9]+(-[a-z0-9]+)*'
  slug.maxLength=100
  slug.readOnly=!!entry
  const order=field('order',String(doc.order)) as HTMLInputElement
  order.type='number'
  order.min='1'
  const classification=select({'':'Pending',Professional:'Professional',Personal:'Personal'},doc.classification)
  const featured=checkbox('Featured on home page',!!doc.featured)
  fields.append(label('Classification',classification),featured.node)
  field('description',doc.description,4)
  field('body',doc.body,6)
  const boxes=categories.map(category=>checkbox(category,doc.categories.includes(category)))
  const chosen=el('fieldset','','fields wide')
  chosen.append(el('legend','Categories'),...boxes.map(box=>box.node))
  fields.append(chosen)
  for(const key of optional) field(key,String(doc[key]||''))
  titles.video='Video · YouTube link or MP4 URL'
  titles.captions='Video captions · VTT URL'
  field('video',doc.video?.youtubeId?'https://youtu.be/'+doc.video.youtubeId:doc.video?.src||'')
  field('captions',doc.video?.captions||'')
  for(const key of lists) {
    const input=field(key,(doc[key] as string[]||[]).join('\n'),3)
    input.placeholder='One item per line'
  }
  for(const key of longFields) field(key,String(doc[key]||''),4)
  const images=mediaEditor(doc)
  const submit=el('button','Publish','button primary')
  const draft=button(entry?.published?'Unpublish and save draft':'Save draft',()=>save(false))
  let busy=false
  async function save(published:boolean) {
    if(busy || !form.reportValidity()) return
    if(!published && entry?.published && !confirm('Remove this project from the next public build?')) return
    busy=true
    draft.disabled=submit.disabled=true
    try {
      const values=new FormData(form)
      const value=(key:string)=>String(values.get(key)||'').trim()
      const next:Project={...doc,title:value('title'),slug:value('slug'),description:value('description'),body:value('body'),
        order:Number(order.value),featured:featured.field.checked,categories:categories.filter((_,i)=>boxes[i].field.checked)}
      if(!next.categories.length || !next.title) throw Error('Enter a title and choose a category.')
      if(classification.value) next.classification=classification.value
      else delete next.classification
      for(const key of [...optional,...longFields]) {
        if(value(key)) next[key]=value(key)
        else delete next[key]
      }
      for(const key of lists) next[key]=value(key).split('\n').map(item=>item.trim()).filter(Boolean)
      for(const key of ['demoUrl','githubUrl','downloadUrl','video','captions']) {
        const href=value(key)
        if(!href) continue
        if(/^\/(?!\/)[\w./-]+$/.test(href) && !['githubUrl','demoUrl'].includes(key)) continue
        if(new URL(href).protocol!=='https:') throw Error('Use HTTPS links.')
      }
      if(value('video')) {
        const source=new URL(value('video'),'https://local.invalid')
        const youtubeId=source.hostname==='youtu.be' ? source.pathname.slice(1) :
          /^(www\.)?youtube\.com$/.test(source.hostname) ? source.searchParams.get('v') || source.pathname.split('/').pop() : null
        if(youtubeId && !/^[\w-]{11}$/.test(youtubeId)) throw Error('Invalid YouTube video ID.')
        next.video=youtubeId?{youtubeId}:{src:value('video'),captions:value('captions')||undefined}
      } else delete next.video
      await images.save(next)
      const row={slug:next.slug,document:next,published}
      if(entry) await update(entry,row)
      else {
        const {error}=await db.from('projects').insert(row)
        if(error) throw error
      }
      await afterSave(published||!!entry?.published,refresh)
    } catch(error) {toast(problem(error))}
    finally {busy=false;draft.disabled=submit.disabled=false}
  }
  form.onsubmit=event=>{event.preventDefault();void save(true)}
  form.append(section(entry?'Edit project':'New project',fields),images.node,actions(submit,draft,button('Cancel',refresh)))
  panel.replaceChildren(form)
  form.querySelector('input')?.focus()
}
export async function projects(panel:HTMLElement,refresh:()=>Promise<void>){
  const {data,error}=await db.from('projects').select('*').order('slug')
  if(error) throw error
  const entries=(data as Entry[]).sort((a,b)=>a.document.order-b.document.order)
  const create=button('New project',()=>editor(panel,refresh,{
    slug:'',title:'',description:'',body:'',technologies:[],order:1+Math.max(0,...entries.map(e=>e.document.order)),categories:[]
  }),true)
  panel.append(actions(create,button('Deploy portfolio',deploy)))
  if(!entries.length) panel.append(el('p','No projects. Import the Markdown seed before enabling CMS builds.'))
  for(const entry of entries) {
    const doc=entry.document
    const edit=button('Edit',()=>editor(panel,refresh,doc,entry))
    const toggle=button(entry.published?'Unpublish':'Publish',async()=>{
      if(entry.published && !confirm('Unpublish '+doc.title+'?')) return
      await update(entry,{published:!entry.published})
      await afterSave(true,refresh)
    })
    const remove=button('Delete',async()=>{
      if(!confirm('Permanently delete '+doc.title+'?')) return
      const {error}=await db.from('projects').delete().eq('slug',entry.slug).eq('updated_at',entry.updated_at).select('slug').single()
      if(error) throw error
      await afterSave(entry.published,refresh)
    })
    panel.append(section(String(doc.order).padStart(2,'0')+' · '+doc.title,
      el('small',(entry.published?'Published':'Draft')+(doc.featured?' · Featured':'')),actions(edit,toggle,remove)))
  }
}
