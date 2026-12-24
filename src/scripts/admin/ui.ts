import { createClient } from '@supabase/supabase-js'
import { authKey, backend } from '../config'

export const db = backend ? createClient(backend.url, backend.key, {auth:{storageKey:authKey}}) : null!
export const byId = <T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T
export const content = byId('content')
export function el<K extends keyof HTMLElementTagNameMap>(tag:K, text='', cls='') {
  const node = document.createElement(tag)
  node.textContent = text
  if (cls) node.className = cls
  return node
}
export function group(cls:string,...nodes:Node[]) {
  const box=el('div','',cls)
  box.append(...nodes)
  return box
}
export const actions = (...nodes:Node[])=>group('actions',...nodes)
export const section = (heading:string,...nodes:Node[])=>group('surface',el('h2',heading),...nodes)

export function toast(message:string) {
  const node=byId('toast')
  node.hidden=false
  node.textContent=message
  clearTimeout(timeout)
  timeout=window.setTimeout(()=>node.hidden=true,6500)
}
let timeout=0

export function problem(error:unknown) {
  return error && typeof error==='object' && 'message' in error ? String(error.message) : 'Request failed. Please retry.'
}

export function button(text:string,run:()=>unknown,primary=false) {
  const node=el('button',text,primary?'button primary':'button')
  node.type='button'
  node.onclick=async()=>{
    node.disabled=true
    try { await run() } catch(error) { toast(problem(error)) }
    finally { node.disabled=false }
  }
  return node
}
export function label(title:string,field:HTMLElement) {
  const item=el('label',title)
  item.append(field)
  return item
}
export function select(options:Record<string,string>,value='') {
  const input=el('select')
  for(const [key,text] of Object.entries(options)) input.add(new Option(text,key,false,key===value))
  return input
}
export function checkbox(title:string,checked:boolean) {
  const field=el('input')
  field.type='checkbox'
  field.checked=checked
  return {field,node:label(title,field)}
}
export type Row=Record<string,string|number|boolean|null>
export type Columns=Record<string,string>
export function table(rows:Row[],columns:Columns) {
  if (!rows.length) return el('p','No records for this selection.')
  const wrap=group('scroll')
  wrap.tabIndex=0
  const grid=el('table')
  const header=grid.createTHead().insertRow()
  for(const title of Object.values(columns)) {
    const cell=el('th',title)
    cell.scope='col'
    header.append(cell)
  }
  const body=grid.createTBody()
  for(const row of rows) {
    const line=body.insertRow()
    for (const key of Object.keys(columns)) line.insertCell().textContent=String(row[key] ?? '—')
  }
  wrap.append(grid)
  return wrap
}
export function csv(rows:Row[], columns:Columns) {
  function quote(value:Row[string]) {
    const text=String(value??'')
    const prefix=typeof value==='string' && /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(text) ? "'" : ''
    return '"'+prefix+text.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+[Object.values(columns),...rows.map(row=>Object.keys(columns).map(k=>row[k]))]
    .map(line=>line.map(quote).join(',')).join('\r\n')
}

export function download(name:string,rows:Row[],columns:Columns) {
  if (!rows.length) return toast('No records to export.')
  const link=el('a')
  link.href=URL.createObjectURL(new Blob([csv(rows,columns)],{type:'text/csv;charset=utf-8'}))
  link.download=name+'-'+range.from+'-'+range.to+'.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

export const ist=(value:string)=>new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',hour12:false})
export const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
export const shift=(iso:string,days:number)=>new Date(Date.parse(iso)+days*86400000).toISOString().slice(0,10)
export const range={from:shift(today(),-29),to:today(),grain:'day'}
export const bounds=()=>[range.from+'T00:00:00+05:30',shift(range.to,1)+'T00:00:00+05:30']
export async function allRows<T>(fetchPage:(offset:number)=>PromiseLike<{data:T[]|null,error:unknown}>) {
  const rows:T[]=[]
  for(;;) {
    const {data,error}=await fetchPage(rows.length)
    if (error || !data) throw error
    rows.push(...data)
    if (data.length<250) return rows
  }
}
