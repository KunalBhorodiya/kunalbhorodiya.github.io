import { backend } from '../config'
import { byId, content, db, el, range, shift, toast, problem } from './ui'
import { inbox, exportInbox } from './inbox'
import { projects, deploy } from './projects'
import { report, dispose } from './reports'
import { settings } from './settings'

const gate=byId('gate')
const studio=byId('studio')
const login=byId<HTMLFormElement>('login')
const signIn=login.querySelector('button')!
const forgot=byId<HTMLButtonElement>('forgot')
const status=byId('login-status')
const rangeForm=byId<HTMLFormElement>('range')
const tabs=[...document.querySelectorAll<HTMLButtonElement>('[data-tab]')]
const mobile=matchMedia('(max-width:850px)')
let tab='overview'
let generation=0
let recovery=location.hash.includes('type=recovery')
let debounce=0
let poll=0
let realtime:ReturnType<typeof db.channel>|undefined
let userId=''
let authorizing=''

function collapse(closed:boolean) {
  studio.classList.toggle('closed',closed)
  byId('collapse').setAttribute('aria-expanded',String(!closed))
  byId('workspace').inert=mobile.matches && !closed
  if (mobile.matches && !closed) tabs.find(t=>t.dataset.tab===tab)?.focus()
}
byId('collapse').onclick=()=>collapse(!studio.classList.contains('closed'))
mobile.onchange=()=>collapse(mobile.matches)
document.addEventListener('keydown',event=>{
  if (event.key==='Escape') {
    collapse(true)
    byId('collapse').focus()
  }
})

function lock(message:string) {
  generation++
  clearTimeout(debounce)
  clearInterval(poll)
  debounce=poll=0
  userId=authorizing=''
  if (realtime) void db.removeChannel(realtime)
  realtime=undefined
  dispose()
  content.replaceChildren()
  studio.hidden=true
  gate.hidden=false
  login.reset()
  status.textContent=message
}

function scheduleRefresh(delay:number) {
  if(!userId || document.hidden || debounce || ['projects','settings'].includes(tab)) return
  debounce=window.setTimeout(()=>{
    debounce=0
    if(document.hidden || content.contains(document.activeElement) || content.querySelector('details[open]')) return
    void refresh(true)
  },delay)
}

// Realtime messages can arrive while this tab is hidden or disconnected.
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden) scheduleRefresh(0)
})
window.addEventListener('focus',()=>scheduleRefresh(0))
window.addEventListener('online',()=>scheduleRefresh(0))

async function refresh(silent=false) {
  if (!userId) return
  clearTimeout(debounce)
  debounce=0
  const current=++generation
  const panel=el('div','','stack')
  if(!silent) {
    dispose()
    content.replaceChildren(el('div','','skeleton'),el('div','','skeleton'))
  }
  try {
    if(tab==='projects') await projects(panel,refresh)
    else if(tab==='inbox') await inbox(panel,refresh)
    else if(tab==='settings') await settings(panel,deploy)
    else await report(tab,panel,()=>current===generation,exportInbox)
    if(current===generation) content.replaceChildren(panel)
  } catch (error) {
    if(current!==generation) return
    if((await db.rpc('is_admin')).data===false) return lock('Administrator access required.')
    toast(problem(error))
    if(!silent) content.replaceChildren(el('p','Unable to load data. Use Refresh to try again.'))
  }
}
function navigate(button:HTMLButtonElement) {
  tab=button.dataset.tab!
  tabs.forEach(item=>item===button ? item.setAttribute('aria-current','page') : item.removeAttribute('aria-current'))
  const heading=byId('heading')
  heading.textContent=button.textContent!
  rangeForm.hidden=['projects','settings'].includes(tab)
  collapse(mobile.matches)
  heading.focus()
  window.scrollTo(0,0)
  void refresh()
}
tabs.forEach(item=>item.onclick=()=>navigate(item))
byId('refresh').onclick=()=>void refresh()
for(const [name,value] of Object.entries(range)) {
  const field=rangeForm.elements.namedItem(name) as HTMLInputElement
  field.value=value
  if(name!=='grain') field.max=range.to
}
rangeForm.onsubmit=event=>{
  event.preventDefault()
  const values=Object.fromEntries(new FormData(rangeForm)) as Record<string,string>
  if(values.from>values.to || values.to>shift(values.from,3660)) return toast('Select an ordered range of up to ten years.')
  Object.assign(range,values)
  void refresh()
}

async function authorize(id:string) {
  if(userId===id || authorizing===id) return
  authorizing=id
  const {data,error}=await db.rpc('is_admin')
  if(authorizing!==id) return
  if(error) throw error
  if(!data) {
    await db.auth.signOut({scope:'local'})
    return lock('Administrator access required.')
  }
  if((await db.auth.getSession()).data.session?.user.id!==id || authorizing!==id) return
  if(realtime) void db.removeChannel(realtime)
  authorizing=''
  userId=id
  gate.hidden=true
  studio.hidden=false
  navigate(tabs[recovery ? tabs.length-1 : 0])
  if(recovery) toast('Set your new password in Settings.')
  recovery=false
  realtime=db.channel('updates-'+crypto.randomUUID()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'site_settings'},()=>{
    scheduleRefresh(1500)
  }).subscribe()
  // Expire the five-minute active count even when no new visitors arrive.
  clearInterval(poll)
  poll=window.setInterval(()=>{
    if(tab==='overview' || tab==='traffic') scheduleRefresh(0)
  },30_000)
}
async function authenticate() {
  if(!backend) {
    status.textContent='Configure the portfolio Supabase URL and publishable key to enable sign-in.'
    return
  }
  db.auth.onAuthStateChange((event,session)=>{
    if(event==='PASSWORD_RECOVERY') recovery=true
    if(!session) lock(event==='SIGNED_OUT'?'Signed out. Sign in to continue.':'')
    else window.setTimeout(()=>authorize(session.user.id).catch(e=>lock(problem(e))),0)
  })
  signIn.disabled=forgot.disabled=false
  login.onsubmit=async event=>{
    event.preventDefault()
    signIn.disabled=true
    status.textContent='Signing in…'
    const fields=new FormData(login)
    try {
      const {error}=await db.auth.signInWithPassword({email:String(fields.get('email')).trim(),password:String(fields.get('password'))})
      if(error) status.textContent=error.message
    } catch { status.textContent='Connection failed. Please try again.' }
    finally { signIn.disabled=false }
  }
  forgot.onclick=async()=>{
    const email=login.querySelector('input')!
    if(!email.reportValidity()) return
    forgot.disabled=true
    const {error}=await db.auth.resetPasswordForEmail(email.value,{redirectTo:location.origin+location.pathname})
    status.textContent=error?.message || 'Check your email for a password reset link.'
    forgot.disabled=false
  }
  byId('logout').onclick=async()=>{
    const {error}=await db.auth.signOut({scope:'local'})
    if(error) toast(error.message)
    else lock('Signed out.')
  }
}
void authenticate().catch(e=>lock(problem(e)))
