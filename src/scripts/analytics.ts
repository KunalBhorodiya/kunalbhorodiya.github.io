import { authKey, submit } from './config'

type Activity = {id:string,kind:string,target:string}
const id = () => crypto.randomUUID()
const detail = document.querySelector<HTMLElement>('[data-detail]')?.dataset.detail || null
const pending:Activity[] = []
const seen = new Set<string>()
let visitor = ''
let page = ''
let session = ''
let started = false
let lastInput = Date.now()
let sample = performance.now()
let elapsed = 0
let depth = 0
let timer = 0
let lastSent = 0

function allowed() {
  return localStorage.getItem('analytics-choice') === 'yes' && !localStorage.getItem(authKey)
}

function trackSessionStart() {
  const saved = JSON.parse(localStorage.getItem('portfolio-session') || 'null')
  const next = saved && Date.now()-saved.at < 1_800_000 ? saved.id : id()
  if (next !== session) {
    session = next
    page = id()
    elapsed = depth = 0
    seen.clear()
  }
  localStorage.setItem('portfolio-session',JSON.stringify({id:session,at:Date.now()}))
}

function environment() {
  const ua = navigator.userAgent
  const browser = /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' :
    /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' :
    /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other'
  const device = /iPad|Tablet|Android(?!.*Mobile)/.test(ua) ? 'Tablet' : /Mobile/.test(ua) ? 'Mobile' : 'Desktop'
  const ref = document.referrer && new URL(document.referrer)
  const source = ref && ref.origin !== location.origin ? ref.hostname.slice(0,100) : 'Direct'
  return { device,browser,os,source }
}

function trackScrollDepth() {
  depth = Math.max(depth,Math.min(100,Math.round(100*(scrollY+innerHeight)/document.documentElement.scrollHeight)))
}

function account() {
  const now = performance.now()
  if (Date.now()-lastInput < 60_000 && document.hasFocus()) elapsed += Math.min(5000,now-sample)
  sample = now
}

function flush() {
  clearTimeout(timer)
  if (!allowed() || !visitor) return
  account()
  trackSessionStart()
  trackScrollDepth()
  const events = pending.splice(0,24)
  lastSent = Date.now()
  const payload = { ...environment(), visitor,session,page,events,project:detail,
    path: location.pathname.replace(/\/index\.html$/, '/'),seconds:Math.min(86400,Math.floor(elapsed/1000)),depth }
  void submit(payload).catch(() => {
    if (session === payload.session && pending.length < 24) pending.unshift(...events)
  })
}

export function trackEvent(kind:string,target:string) {
  if (!allowed() || !visitor) return
  pending.push({id:id(),kind,target})
  clearTimeout(timer)
  timer = window.setTimeout(flush,500)
}
export const trackProjectView = () => flush()
export const trackPageView = () => detail ? trackProjectView() : flush()
export const trackResumeDownload = () => trackEvent('resume_download','resume')
export const trackSocialClick = (label:string) => trackEvent('social',label)
export const trackVideoPlay = () => detail && trackEvent('play',detail)
export const trackContactSubmission = () => trackEvent('contact','inquiry')
export const trackSessionEnd = () => flush()

function outbound(event:MouseEvent) {
  if (!(event.target instanceof Element) || event.button>1) return
  const link = event.target.closest('a')
  if (!link) return
  const slug = link.closest<HTMLElement>('[data-card]')?.dataset.card
  if (slug) trackEvent('click',slug)
  else if (link.dataset.social) trackSocialClick(link.dataset.social)
  else if (link.hasAttribute('download')) trackResumeDownload()
  else if (link.classList.contains('resume-nav')) trackEvent('resume_view','resume')
  else if (detail && /^https?:/.test(link.protocol) && (link.origin!==location.origin || link.matches('.button'))) {
    const kind = link.hostname === 'github.com' ? 'repository' :
      link.matches('.button') || link.hostname==='drive.google.com' ? 'demo' : 'external'
    trackEvent(kind,detail)
  }
}

export function start() {
  if (!allowed()) return
  if (started) {
    if (!visitor) location.reload()
    return
  }
  started = true
  const saved = JSON.parse(localStorage.getItem('portfolio-visitor') || 'null')
  visitor = saved?.until > Date.now() ? saved.id : id()
  localStorage.setItem('portfolio-visitor',JSON.stringify({id:visitor,until:Date.now()+90*86400000}))
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const slug = (entry.target as HTMLElement).dataset.card!
      if (entry.isIntersecting && !document.hidden && !seen.has(slug)) {
        seen.add(slug)
        trackEvent('impression',slug)
      }
    }
  },{threshold:0.15})
  function observe() {
    observer.disconnect()
    document.querySelectorAll('[data-card]').forEach(card => observer.observe(card))
  }
  function activate() {
    if (!allowed()) return
    sample = performance.now()
    lastInput = Date.now()
    trackPageView()
    observe()
  }
  document.addEventListener('visibilitychange',()=>document.hidden ? trackSessionEnd() : activate())
  window.addEventListener('pagehide',trackSessionEnd)
  window.addEventListener('storage', e => {
    if (e.key==='analytics-choice' && e.newValue!=='yes') {
      visitor=''
      pending.length=0
    }
  })
  for (const type of ['scroll','pointerdown','keydown','mousemove']) {
    window.addEventListener(type,()=>{
      if (Date.now()-lastInput>60_000) activate()
      lastInput=Date.now()
    },{passive:true})
  }
  document.addEventListener('click',outbound,true)
  document.addEventListener('auxclick',outbound,true)
  document.addEventListener('inquiry-sent',trackContactSubmission)
  document.querySelectorAll('video').forEach(video=>{
    video.addEventListener('play',trackVideoPlay)
    video.addEventListener('ended',()=>detail && trackEvent('complete',detail))
  })
  window.setInterval(()=>{
    if (document.hidden || !allowed() || Date.now()-lastInput>60_000) return
    account()
    if (Date.now()-lastSent>=30_000) flush()
  },3000)
  if (!document.hidden) activate()
}
