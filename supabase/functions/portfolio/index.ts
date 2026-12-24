import { createClient } from 'npm:@supabase/supabase-js@2'

const origin = Deno.env.get('PORTFOLIO_ORIGIN')!
const url = Deno.env.get('SUPABASE_URL')!
const headers = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Cache-Control': 'no-store',
}
const reply = (status: number) => Response.json({ ok: status === 200 }, { status, headers })
const uuid = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i
const kinds = ['impression','click','play','complete','repository','demo','external','resume_view','resume_download','social','contact']
const networks = ['GitHub','LinkedIn','Email','YouTube','ArtStation']
function valid(data: Record<string, unknown>) {
  const c = data.contact
  if (c && typeof c === 'object') {
    const { id,name,email,company,subject,message,website } = c as Record<string,string>
    return !website && uuid.test(id) && [name,email,subject,message].every(x => typeof x==='string' && x.trim())
      && typeof company==='string' && name.length<=100 && company.length<=120 && subject.length<=160
      && email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      && message.trim().length>=10 && message.length<=4000 && !/[\r\n]/.test(name+email+company+subject)
  }
  const slug = (value: unknown) => typeof value==='string' && /^[a-z0-9-]{1,100}$/.test(value)
  return !('contact' in data) && [data.visitor,data.session,data.page].every(id => typeof id==='string' && uuid.test(id))
    && typeof data.path==='string' && /^\/[a-z0-9/_-]{0,180}$/i.test(data.path)
    && (data.project===null || slug(data.project))
    && typeof data.source==='string' && /^[a-z0-9.-]{1,100}$/i.test(data.source)
    && ['device','browser','os'].every(k=>typeof data[k]==='string' && /^[a-z0-9 .-]{1,24}$/i.test(data[k] as string))
    && Number.isInteger(data.seconds) && Number.isInteger(data.depth)
    && Array.isArray(data.events) && data.events.length<=24 && data.events.every(e =>
      uuid.test(e.id) && kinds.includes(e.kind) && (e.kind==='social' ? networks.includes(e.target) : slug(e.target)))
}

async function dispatch(req: Request) {
  const token = req.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1]
  if (!token) return reply(401)
  const client = createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
    global: {headers:{Authorization:'Bearer '+token}}, auth:{persistSession:false},
  })
  const {data:{user}} = await client.auth.getUser(token)
  if (!user || (await client.rpc('is_admin')).data!==true) return reply(403)
  const secret = Deno.env.get('PAGES_DISPATCH_TOKEN')
  if (!secret) return reply(503)
  const response = await fetch('https://api.github.com/repos/' + Deno.env.get('PORTFOLIO_REPOSITORY') + '/actions/workflows/deploy-pages.yml/dispatches',{
    method:'POST', headers:{Authorization:'Bearer '+secret,Accept:'application/vnd.github+json','User-Agent':'portfolio-cms','Content-Type':'application/json'},
    body: JSON.stringify({ref:'main'}),
  })
  await response.body?.cancel()
  return reply(response.ok ? 200 : 502)
}

Deno.serve(async req => {
  if (!origin || req.headers.get('origin')!==origin) return reply(403)
  if (req.method==='OPTIONS') return new Response(null,{headers})
  if (req.method!=='POST' || !req.headers.get('content-type')?.startsWith('application/json')) return reply(400)
  try {
    if (Number(req.headers.get('content-length'))>16384) return reply(413)
    const reader=req.body?.getReader()
    if(!reader) return reply(400)
    const decoder=new TextDecoder()
    let raw=''
    while(true){
      const {value,done}=await reader.read()
      if(done) break
      raw+=decoder.decode(value,{stream:true})
      if(raw.length>16384){await reader.cancel();return reply(413)}
    }
    const data=JSON.parse(raw+decoder.decode())
    if(data?.deploy===true) return await dispatch(req)
    if(!data || !valid(data)) return reply(400)
    const salt=Deno.env.get('RATE_SALT')
    if(!salt) return reply(503)
    // Use only gateway-provided network information, never store the address.
    const address=req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'shared'
    const bytes=new TextEncoder().encode(salt+'|'+(data.contact?'form':'stats')+'|'+address)
    const token_hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-')
    const client=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}})
    // Only trust a header when the deployment gateway overwrites client input.
    const header=Deno.env.get('TRUSTED_COUNTRY_HEADER')
    const code=header && req.headers.get(header)?.toUpperCase()
    const nation=code && /^[A-Z]{2}$/.test(code) ? code : null
    const {data:accepted,error}=await client.rpc('intake',{token_hash,payload:data,nation})
    return reply(error ? 400 : accepted ? 200 : 429)
  } catch {return reply(400)}
})
