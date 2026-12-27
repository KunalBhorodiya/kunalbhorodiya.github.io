import { Chart, BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip } from 'chart.js'
import { db, byId, range, shift, el, group, button, section, table, download, allRows, ist, select, label, type Row, type Columns } from './ui'

Chart.register(BarController,BarElement,CategoryScale,LinearScale,Legend,Tooltip)
const charts:Chart[]=[]
export function dispose(){ charts.splice(0).forEach(chart=>chart.destroy()) }
const labels:Columns={
  visits:'Total visits',visitors:'Unique visitors',returning_visitors:'Returning visitors',views:'Page views',
  projects:'Project views',downloads:'Download clicks',inquiries:'Contact inquiries',github:'GitHub clicks',
  linkedin:'LinkedIn clicks',duration:'Avg. session (s)',depth:'Avg. scroll (%)',active:'Active in 5 min',
  previews:'Resume view clicks',downloaders:'Unique downloaders',conversion:'Conversion (%)',
  social:'Social clicks',unique_social:'Unique clickers',
}
const projectColumns={title:'Project',project:'Slug',views:'Views',previous:'Prior views',seconds:'Active seconds',impressions:'Impressions',
  clicks:'Clicks',engagement:'Engagement %',plays:'Plays',completions:'Completions',github:'GitHub',demos:'Demos',links:'External'}
const trafficColumns={period:'Period (IST)',views:'Views',visits:'Sessions',visitors:'Visitors',returning_visitors:'Returning visitors',downloads:'Download clicks',social:'Social clicks'}
const dimensionColumns={label:'Group',val:'Value',visits:'Sessions',visitors:'Visitors',views:'Views'}
const socialColumns={target:'Network',clicks:'Clicks',visitors:'Unique clickers'}
const resumeColumns={time:'Date (IST)',action:'Action',source:'Source',device:'Device'}
interface Report {summary:Record<string,number>,traffic:Row[],projects:Row[],dimensions:Row[],networks:Row[]}
async function getReport(from:string,to:string):Promise<Report>{
  const {data,error}=await db.rpc('portfolio_report',{first_day:from,last_day:to,grain:range.grain})
  if(error) throw error
  const stats=data.summary
  stats.conversion=stats.visitors ? +(100*stats.downloaders/stats.visitors).toFixed(1) : 0
  return data
}
async function history() {
  const events=await allRows<Row>(offset=>db.rpc('resume_history',{first_day:range.from,last_day:range.to}).range(offset,offset+249))
  return events.map(row=>({...row,time:ist(String(row.happened)),action:row.action==='resume_view'?'View link':'Download click'}))
}
function metric(title:string,value:number|string|null,previous?:number) {
  const card=group('metric',el('small',title),el('strong',value?.toLocaleString('en-IN')??'—'))
  if(typeof value==='number' && previous!=null) {
    const delta=previous ? Math.round(1000*(value-previous)/previous)/10 : 0
    const change = !previous && value ? 'New' : (delta>0?'+':'')+delta+'%'
    card.append(el('small',change+' vs '+previous,delta<0?'negative':delta>0?'positive':''))
  }
  return card
}

function plot(title:string,rows:Row[],key:string,series:Columns) {
  if(!rows.some(r=>Object.keys(series).some(k=>Number(r[k])>0))) return section(title,el('p','No activity in this period.'))
  const canvas=el('canvas')
  canvas.setAttribute('aria-label',title)
  canvas.setAttribute('role','img')
  const colors=['#ffae64','#8fbaa7','#b5a5ec','#e6d6ab']
  const chart=new Chart(canvas,{
    type:'bar',
    data:{labels:rows.map(row=>String(row[key])),datasets:Object.entries(series).map(([field,name],i)=>({
      label:name, data:rows.map(row=>Number(row[field]||0)),backgroundColor:colors[i],borderRadius:3,maxBarThickness:40,
    }))},
    options:{maintainAspectRatio:false,animation:false,color:'#eee8dd',
      interaction:{mode:'index',intersect:false},scales:{
        x:{grid:{display:false},ticks:{color:'#b9b6ad',maxTicksLimit:10}},
        y:{beginAtZero:true,grid:{color:'#302f2a'},ticks:{color:'#b9b6ad',precision:0}}
      }}
  })
  charts.push(chart)
  return section(title,group('plot',canvas))
}

export async function report(tab:string,panel:HTMLElement,current:()=>boolean,exportInbox:()=>Promise<void>){
  const days=1+(Date.parse(range.to)-Date.parse(range.from))/86400000
  const prior=shift(range.from,-days)
  const end=shift(range.from,-1)
  const [data,old,totals,events]=await Promise.all([
    getReport(range.from,range.to),getReport(prior,end),
    tab==='overview'?db.rpc('visitor_totals'):null,tab==='resume'?history():[],
  ])
  if(!current()) return
  if(totals?.error) throw totals.error
  dispose()
  byId('comparison').textContent='India Standard Time · Compared with '+prior+' to '+end
  const {summary,traffic,dimensions,networks,projects}=data
  for(const row of projects) row.previous=old.projects.find(p=>p.project===row.project)?.views??0
  const cards=(keys:string)=>group('cards',...keys.split(' ').map(key=>metric(labels[key],summary[key],old.summary[key])))
  const trafficPlot=()=>plot('Traffic',traffic,'period',{visitors:'Visitors',views:'Views',returning_visitors:'Returning visitors'})
  const projectPlot=()=>plot('Project comparison',projects,'title',{views:'Views',previous:'Prior views',clicks:'Clicks'})
  if (tab==='overview' || tab==='traffic') {
    const updated = new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour12:false})
    panel.append(el('small','Updated '+updated+' IST. Visits count only after visitors allow analytics. Signed-in admins are excluded. Inquiries count even when analytics is declined.'))
  }
  if(tab==='overview') {
    const groupBox=cards('visits visitors views projects downloads inquiries github linkedin duration returning_visitors')
    for(const [key,title] of Object.entries({today:'Today',yesterday:'Yesterday',week:'Last 7 days',month:'Last 30 days'})) {
      const [value,before]=totals!.data[key]
      groupBox.append(metric(title+' · visitors',value,before))
    }
    groupBox.append(metric('Active in 5 min',summary.active),metric('Most viewed project',projects[0]?.views?String(projects[0].title):null))
    panel.append(groupBox,trafficPlot(),section('Top projects',table(projects.slice(0,5),{title:'Project',views:'Views',previous:'Prior views',clicks:'Clicks'})))
  } else if(tab==='traffic') {
    const priorDimension=document.querySelector<HTMLSelectElement>('#traffic-dimension')?.value
    const dimension=select(Object.fromEntries([...new Set(dimensions.map(r=>String(r.label)))].map(value=>[value,value])),priorDimension)
    dimension.id='traffic-dimension'
    const breakdown=group('stack')
    function draw(){
      const rows=dimensions.filter(row=>row.label===dimension.value)
      breakdown.replaceChildren(table(rows,dimensionColumns))
    }
    dimension.onchange=draw
    draw()
    panel.append(cards('visits visitors returning_visitors duration depth views'),metric('Active in 5 min',summary.active),trafficPlot(),
      section('Traffic breakdown',label('Dimension',dimension),breakdown),section('Traffic over time',table(traffic,trafficColumns)))
  } else if(tab==='work') {
    panel.append(projectPlot(),section('Projects by views',table(projects,projectColumns),
      el('small','Engagement is the share of card impressions with a click. Video completion is measured on native videos.')))
  } else if(tab==='resume') {
    panel.append(cards('previews downloads downloaders conversion'),plot('Download clicks',traffic,'period',{downloads:'Clicks'}),
      section('Resume activity',el('p','Conversion measures unique visitors who clicked download. File saves and PDF opens cannot be confirmed.'),
        table(events,resumeColumns)))
  } else if(tab==='social') {
    panel.append(cards('social unique_social'),plot('Outbound clicks',traffic,'period',{social:'Clicks'}),
      section('Links clicked',table(networks,socialColumns)))
  } else {
    const file=(name:string,rows:Row[],columns:Columns)=>button(name,()=>download(name,rows,columns))
    panel.append(section('CSV reports',el('p','Exports use the selected dates in India Standard Time.'),
      group('actions',file('Traffic',traffic,trafficColumns),file('Visitor breakdown',dimensions,dimensionColumns),
        file('Projects',projects,projectColumns),file('Social links',networks,socialColumns),
        button('Resume events',async()=>download('Resume',await history(),resumeColumns)),button('Contact messages',exportInbox),
        file('Summary',[summary,old.summary].map((row,i)=>({...row,period:i?prior+' to '+end:range.from+' to '+range.to})),{period:'Dates',...labels}))))
  }
}
