import {index,group,matches,csv,source,period,pair,agencyLinks} from './model.mjs'
import {loadJSON,loadTable} from '../compact.mjs'
const $=id=>document.getElementById(id)
const fields=['q','buyer','period','rank']
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e}
const num=x=>x.toLocaleString('en-CA')
const money=(n,d=0)=>(us?'USD ':'CAD ')+n.toLocaleString('en-CA',{minimumFractionDigits:d,maximumFractionDigits:d})
const cache=new Map()
const pageSize=7
const shownPaths=4
const compactNumber=new Intl.NumberFormat('en-CA',{notation:'compact',maximumFractionDigits:2})
let pathListOpen=false
function resetList(){
  pathListOpen=false
  $('links').scrollTop=0
}
let us=false, rows, found, ranked, pos=0, choice='',partner='',limit=5,version=0
function options(id,pairs,label){
  $(id).replaceChildren(new Option(label,''))
  for(const [key,value] of pairs) $(id).add(new Option(value,key))
}
async function load(state){
  const ticket=++version
  us=state.get('view')==='us'
  $('ca').setAttribute('aria-pressed',!us)
  $('us').setAttribute('aria-pressed',us)
  $('app').hidden=true
  resetList()
  for(const id of ['recipients-count','rows-count','sum-count']) $(id).textContent='…'
  $('edition').textContent='Reading saved records…'
  try{
    const file=us?'subcontracts':'recipients'
    if(!cache.has(file)){
      const data=us?await loadJSON('../data/subcontracts.json'):
        await loadTable('../data/recipients','rows')
      data.rows=index(data.rows)
      cache.set(file,data)
    }
    if(ticket!==version)return
    const data=cache.get(file)
    rows=data.rows
    const dates=[...new Set(rows.map(period))].sort().reverse()
    $('edition').textContent=(us?
      'USAspending · Up to 100 large positive subcontracts per fiscal year, FY'+dates.at(-1)+'–'+dates[0]+'. Canadian recipients only.':
      'Federal awards · '+data.window.join(' to ')+'. Named suppliers with positive original values. '+num(data.skipped)+' exclusions.')+' Saved '+data.checked+'.'
    options('buyer',[...new Map(rows.map(r=>[r.buyerId||r.buyer,r.buyer]))].sort((a,b)=>a[1].localeCompare(b[1])),'All buyers')
    options('period',dates.map(x=>[x,(us?'FY ':'')+x]),us?'All fiscal years':'All months')
    for(const id of fields){
      const value=state.get(id)||''
      // A linked buyer can leave the rolling year. Preserve that selection
      // and show zero rows rather than resetting to every department.
      if(id==='buyer' && value && ![...$(id).options].some(o=>o.value===value)){
        $(id).add(new Option(value.slice(0,80)+' (absent from this edition)',value))
      }
      $(id).value=id==='buyer'?value:value.slice(0,200)
      if($(id).tagName==='SELECT'&&$(id).selectedIndex<0)$(id).selectedIndex=0
    }
    choice=state.get('recipient')||''
    partner=state.get('path')||''
    limit=5
    search()
    $('app').hidden=false
  }catch{
    if(ticket===version)$('edition').textContent='Could not read this snapshot. Try reloading, switch sources or use the direct links below.'
  }
}
function updateLink(){
  const params=new URLSearchParams()
  if(us)params.set('view','us')
  for(const id of fields)if($(id).value && (id!=='rank'||$(id).value!=='buyers'))params.set(id,$(id).value)
  if(choice)params.set('recipient',choice)
  if(partner)params.set('path',partner)
  const url=location.pathname+(params.size?'#'+params:'')
  if(location.pathname+location.search+location.hash!==url)history.replaceState(null,'',url)
  $('share').href=url
}
function search(){
  resetList()
  found=matches(rows,$('q').value,$('buyer').value,$('period').value)
  ranked=group(found,$('rank').value)
  pos=Math.floor(Math.max(0,ranked.findIndex(g=>g.key===choice))/pageSize)
  const total=found.reduce((s,r)=>s+Math.round(r.value*100),0)/100
  $('recipients-count').textContent=num(ranked.length)
  $('rows-count').textContent=num(found.length)
  $('sum-count').replaceChildren(node('small',us?'USD ':'CAD '),compactNumber.format(total))
  $('sum-count').title=money(total,2)
  $('summary').textContent=ranked.length?num(found.length)+(found.length===1?' record':' records')+' · '+money(total,2)+' in reported values.':'No records match these filters. Reset to see all recipients.'
  $('download').disabled=!ranked.length
  render()
}
function bar(container,label,detail,fraction,selected,choose,position){
  const button=node('button','')
  button.setAttribute('aria-pressed',selected)
  const stripe=node('i','')
  stripe.style.width=(100*fraction)+'%'
  stripe.setAttribute('aria-hidden','true')
  if(position)button.append(node('em',num(position)))
  button.append(node('strong',label),node('span',detail),stripe)
  button.onclick=choose
  $(container).append(button)
}
function onward(container,row){
  const box=$(container)
  box.replaceChildren()
  box.hidden=true
  if(us || !row?.buyerId)return
  for(const {label,href} of agencyLinks(row.buyerId)){
    const a=node('a',label)
    a.href=href
    box.append(a)
  }
  if(box.childElementCount){
    box.append(node('small',row.buyer+' · Department-wide records. This does not link a supplier to a particular tender or grant.'))
    box.hidden=false
  }
}
function render(){
  onward('next-buyer',$('buyer').value ? rows.find(r=>r.buyerId===$('buyer').value) : null)
  onward('next-path',null)
  $('leaders').replaceChildren()
  $('story').hidden=!ranked.length
  $('jump-to-story').hidden=!ranked.length
  $('prev').disabled=pos===0
  $('next').disabled=(pos+1)*pageSize>=ranked.length
  $('page').textContent=ranked.length?(pos+1)+' / '+num(Math.ceil(ranked.length/pageSize)):''
  const rank=$('rank').value
  $('basis').textContent='Select a recipient to see its records. Bars show '+$('rank').selectedOptions[0].text.toLowerCase()+'.'
  const visible=ranked.slice(pos*pageSize,(pos+1)*pageSize)
  const entry=visible.find(g=>g.key===choice)||visible[0]
  if(!entry){choice='';partner='';updateLink();return}
  for(const [idx,g] of visible.entries()){
    const detail=num(g.buyers)+(g.buyers===1?' buyer':' buyers')+' · '+num(g.n)+(g.n===1?' record':' records')+' · '+money(g.value)
    bar('leaders',g.name,detail,g[rank]/ranked[0][rank],entry===g,()=>{
      choice=g.key;partner='';limit=5;resetList();render()
      $('story').focus({preventScroll:true})
      if(matchMedia('(max-width: 850px)').matches)$('story').scrollIntoView({block:'start'})
    },pos*pageSize+idx+1)
  }
  const links=group(entry.rows,'value',pair)
  $('name').textContent=entry.name
  $('facts').textContent=money(entry.value,2)+' across '+num(entry.n)+' matching '+(us?'subcontract':'award')+(entry.n===1?' record':' records')+'. '+(us&&entry.key!==entry.name?'Recipient UEI '+entry.key:'')
  $('partners').textContent=us?'Agencies and prime contractors':'Federal buyers'
  $('links').replaceChildren()
  const active=links.find(g=>g.key===partner)
  if(!active) partner=''
  if(!$('buyer').value)onward('next-path',(active || (links.length===1 ? links[0] : null))?.rows[0])
  $('clear-path').hidden=!active
  $('all-paths').hidden=links.length<=shownPaths
  $('all-paths').textContent=pathListOpen?'Show fewer':('Show all '+num(links.length)+(us?' paths':' buyers'))
  $('all-paths').setAttribute('aria-expanded',String(pathListOpen))
  // Keep a selected path visible when the list is collapsed.
  const shown=pathListOpen?links:links.slice(0,shownPaths)
  if(active && !shown.includes(active))shown[shown.length-1]=active
  for(const link of shown){
    const r=link.rows[0]
    const label=us?r.buyer+' → '+r.prime:r.buyer
    const desc=money(link.value)+' · '+(100*link.value/entry.value).toFixed(1)+'% of matched value · '+num(link.n)+(link.n===1?' record':' records')
    bar('links',label,desc,link.value/links[0].value,active===link,()=>{
      choice=entry.key;partner=active===link?'':link.key;limit=5
      const scroll=$('links').scrollTop
      render()
      $('links').scrollTop=scroll
      $('links').children[shown.indexOf(link)].focus({preventScroll:true})
    })
  }
  $('instructions').textContent=(active?'Showing the selected path. Select it again to show all paths.':'Choose a path above to narrow the records.')+(us?' Open the prime award and look for the ID in Sub-Awards.':' Open a reference in the federal register.')
  const evidence=(active||entry).rows.sort((a,b)=>b.date.localeCompare(a.date))
  $('proof-count').textContent=num(evidence.length)+(evidence.length===1?' record':' records')
  $('proof').replaceChildren()
  for(const r of evidence.slice(0,limit)){
    const article=node('article','')
    const a=node('a',(us?'Subaward ':'Reference ')+r.ref)
    a.href=source(r)
    a.referrerPolicy='no-referrer'
    article.append(node('strong',r.date+' · '+money(r.value,2)),node('div',[r.buyer,r.prime,r.name].filter(Boolean).join(' → ')),node('small','Contract '+r.award),a)
    if(!us){
      const view=node('a','View in Disclosures')
      view.href='../#'+new URLSearchParams({q:r.ref})
      article.append(view)
    }
    $('proof').append(article)
  }
  $('more').hidden=limit>=evidence.length
  updateLink()
}
$('all-paths').onclick=()=>{
  pathListOpen=!pathListOpen
  render()
  const selected=$('links').querySelector('button[aria-pressed=true]')
  if(selected)selected.scrollIntoView({block:'nearest'})
  else $('links').scrollTop=0
}
$('clear-path').onclick=()=>{
  partner='';limit=5;resetList();render()
  $('links').firstElementChild?.focus({preventScroll:true})
}
$('jump-to-story').onclick=()=>{
  $('story').focus({preventScroll:true})
  $('story').scrollIntoView({block:'start'})
}
for(const id of fields)$(id).addEventListener('input',()=>{
  choice='';partner='';limit=5;search()
})
for(const id of ['ca','us'])$(id).onclick=()=>load(new URLSearchParams({view:id}))
$('reset').onclick=()=>load(new URLSearchParams({view:us?'us':'ca'}))
$('more').onclick=()=>{limit+=10;render()}
for(const id of ['prev','next'])$(id).onclick=()=>{
  pos+=id==='prev'?-1:1;choice='';partner='';limit=5;resetList();render();$('leaders').firstElementChild.focus()
}
$('download').onclick=()=>{
  const a=node('a','')
  a.download=us?'subcontracts-usd.csv':'awards-cad.csv'
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv(found)],{type:'text/csv;charset=utf-8'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function restore(){load(new URLSearchParams(location.hash.slice(1)))}
window.addEventListener('hashchange',()=>{if(!location.hash||location.hash.includes('='))restore()})
restore()
