import { db, actions, button, el, select, label, section, download, ist, bounds, allRows, problem, toast } from './ui'

const size=10
let page=0
let search=''
let filter='inbox'
let sort='newest'
const columns={time:'Received (IST)',name:'Name',email:'Email',company:'Company',subject:'Subject',message:'Message',is_read:'Read',starred:'Starred',archived:'Archived'}

function query(full:boolean, offset:number) {
  const [start,end]=bounds()
  let request=db.from('contact_messages').select('*',{count:'exact'}).gte('created_at',start).lt('created_at',end)
  if(!full) {
    if(filter!=='all') request=request.eq('archived',filter==='archived')
    if(filter==='starred') request=request.eq('starred',true)
    if(filter==='unread') request=request.eq('is_read',false)
    const term=search.replace(/[^\p{L}\p{N} @.-]/gu,' ').trim()
    if(term) request=request.or(['name','email','subject','company','message'].map(field=>field+'.ilike.%'+term+'%').join(','))
  }
  return request.order(sort==='name'?'name':'created_at',{ascending:sort!=='newest'}).order('id').range(offset,offset+(full?249:size-1))
}

export async function exportInbox(full=true) {
  const rows=await allRows<Record<string,string>>(offset=>query(full,offset).range(offset,offset+249))
  download('Messages',rows.map(row=>({...row,time:ist(row.created_at)})),columns)
}

export async function inbox(panel:HTMLElement,refresh:()=>Promise<void>) {
  const box=el('input')
  box.type='search'
  box.value=search
  box.maxLength=90
  const folder=select({inbox:'Inbox',unread:'Unread',starred:'Starred',archived:'Archive',all:'All'},filter)
  const ordering=select({newest:'Latest first',oldest:'Oldest first',name:'Sender A–Z'},sort)
  function apply(){
    page=0
    search=box.value
    filter=folder.value
    sort=ordering.value
    return refresh()
  }
  const form=el('form','','actions')
  form.append(label('Search',box),label('Folder',folder),label('Sort',ordering),el('button','Search','button'),button('Export matches',()=>exportInbox(false)))
  form.onsubmit=event=>{event.preventDefault();void apply()}
  folder.onchange=ordering.onchange=()=>void apply()
  const {data,error,count}=await query(false,page*size)
  if(error) throw error
  if(!data?.length && page>0) {
    page=0
    return refresh()
  }
  const list=section((count??0)+' messages',form)
  for(const row of data??[]) {
    const item=el('details')
    const title=el('summary',(row.starred?'★ ':'')+(row.is_read?'':'Unread · ')+row.subject+' · '+row.name+' · '+ist(row.created_at))
    async function update(values:Record<string,boolean>) {
      const {error}=await db.from('contact_messages').update(values).eq('id',row.id).select('id').single()
      if(error) throw error
      Object.assign(row,values)
    }
    item.ontoggle=()=>{
      if(item.open && !row.is_read) void update({is_read:true}).then(()=>title.textContent=title.textContent!.replace('Unread · ','')).catch(e=>toast(problem(e)))
    }
    const toggle=(text:string,key:string)=>button(text,async()=>{
      await update({[key]:!row[key]})
      await refresh()
    })
    const remove=button('Delete',async()=>{
      if(!confirm('Permanently delete this message from '+row.name+'?')) return
      const {error}=await db.from('contact_messages').delete().eq('id',row.id)
      if(error) throw error
      await refresh()
    })
    item.append(title,el('p',[row.name,row.company,row.email].filter(Boolean).join(' · ')),el('p',row.message),
      actions(button('Mark unread',async()=>{await update({is_read:false});await refresh()}),
        toggle(row.starred?'Unstar':'Star','starred'),toggle(row.archived?'Restore':'Archive','archived'),remove))
    list.append(item)
  }
  if(!count) list.append(el('p','No messages match these filters.'))
  const back=button('Previous',()=>{page--;return refresh()})
  const next=button('Next',()=>{page++;return refresh()})
  back.disabled=page===0
  next.disabled=(page+1)*size>=(count||0)
  list.append(actions(back,el('small','Page '+(page+1)),next))
  panel.append(list)
}
