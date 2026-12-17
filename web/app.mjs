import {showGroups,initRevisions,jumpToPath} from './editions.mjs';
import config from './config.mjs';
import {filterRows,counts,csv,textValue,format,summaryForCapture} from './shared.mjs?v=diary2';
import {amendmentChanges,analyse,present,indexRecord,terms,evidence,narrativeFields} from './model.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const link=(label,url)=>{const a=el('a',label);if(/^https:\/\//.test(url)||/^\.\//.test(url))a.href=url;return a;};
let current,data,history=[],visible=[],page=0,loadVersion=0;const size=40;const state={q:'',facets:{},min:'',max:'',days:'30'};
document.documentElement.style.setProperty('--accent',config.accent);document.documentElement.style.setProperty('--tint',config.tint);
for(const k of ['eyebrow','intro','explorer-title','method-title','cadence'])if(config[k])$(k).textContent=config[k];
for(const p of config.method)$('explanation').append(el('p',p));
for(const r of config.related)$('related').append(link(r.label,r.url));
function setOptions(select,values,first){select.replaceChildren();if(first)select.append(new Option(first,''));for(const v of values)select.append(new Option(textValue(v),textValue(v)));}
function makeControls(){
 $('facets').replaceChildren();for(const f of config.facets){const label=el('label',f.label),select=el('select');select.id='filter-'+f.key;setOptions(select,[...new Set(data.records.flatMap(r=>Array.isArray(r[f.key])?r[f.key]:[r[f.key]??'']))].filter(v=>v!=='').sort((a,b)=>String(a).localeCompare(String(b))),'All '+f.label.toLowerCase());select.value=state.facets[f.key]||'';select.addEventListener('change',()=>{state.facets[f.key]=select.value;page=0;render();});label.append(select);$('facets').append(label);}
}
for(const x of config.controls||[]){const label=el('label',x.label),input=el(x.options?'select':'input');input.id='control-'+x.key;if(x.options){for(const o of x.options)input.append(new Option(o.label,o.value));}else{input.type=x.type||'number';input.step='0.01';input.placeholder=x.placeholder||'No limit';}input.value=x.default??'';state[x.key]=input.value;input.addEventListener('input',async()=>{state[x.key]=input.value;page=0;if(x.key==='province'||x.key==='version'){state.facets={...(config.defaults||{})};await reloadSelection();}else render();});label.append(input);$('extra-controls').append(label);}
function panel(spec){const section=el('section',undefined,'panel');section.append(el('h3',spec.title));if(spec.note)section.append(el('p',spec.note));const items=spec.items||[];
 if(spec.type==='heatmap'){const wrap=el('div',undefined,'heat-scroll'),grid=el('div',undefined,'heatmap');grid.append(el('span',''));for(let h=0;h<24;h++)grid.append(el('span',String(h),'axis'));for(let d=0;d<7;d++){grid.append(el('span',['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d],'axis'));for(let h=0;h<24;h++){const item=items.find(x=>x.weekday===d&&x.hour===h);const cell=el('div',item?.value==null?'·':Math.round(item.value),'heatcell');cell.style.background=item?.value==null?'#e9eef0':`hsl(188 50% ${Math.max(30,95-Math.min(item.value,90)*.65)}%)`;cell.style.color=item?.value>50?'white':'#142b35';cell.title=item?.detail||'No usable reports';grid.append(cell);}}wrap.append(grid);section.append(wrap);
 }else if(spec.type==='line'){
 const points=items.filter(x=>Number.isFinite(x.value));if(points.length){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 700 180');svg.setAttribute('role','img');svg.setAttribute('aria-label',spec.title);svg.setAttribute('class','spark');let lo=Math.min(...points.map(p=>p.value)),hi=Math.max(...points.map(p=>p.value));if(lo===hi)hi=lo+1;const poly=document.createElementNS(ns,'polyline');poly.setAttribute('points',points.map((p,i)=>`${20+i/Math.max(1,points.length-1)*660},${145-(p.value-lo)/(hi-lo)*125}`).join(' '));poly.setAttribute('fill','none');poly.setAttribute('stroke',config.accent);poly.setAttribute('stroke-width','2');svg.append(poly);section.append(svg,el('p',`${points[0].label} to ${points.at(-1).label} · range ${format(lo)}–${format(hi)} ${spec.unit||''}`));const detail=el('details');detail.append(el('summary','Read chart values'));const list=el('ul');for(const p of points)list.append(el('li',`${p.label}: ${format(p.value)} ${spec.unit||''}`));detail.append(list);section.append(detail);}
 }else {const top=items.slice(0,12),max=Math.max(...top.map(x=>x.value),1);for(const p of top){const row=el('div',undefined,'bar'),name=el('span',p.label,'bar-label');name.title=p.label;const track=el('div',undefined,'bar-track'),fill=el('div',undefined,'bar-fill');fill.style.width=Math.max(0,p.value/max*100)+'%';track.append(fill);row.append(name,track,el('span',format(p.value)+(spec.unit||''),'bar-value'));section.append(row);}if(!top.length)section.append(el('p','No comparable records in this selection.'));}
 return section;
}
function detail(r){$('detail').hidden=false;$('detail').replaceChildren(el('h3',textValue(r[config.columns[0].key])));const pathLink=jumpToPath(r);if(pathLink)$('detail').append(pathLink);const dl=el('dl');for(const [k,v] of Object.entries(r)){if(k.startsWith('_')||v===null)continue;dl.append(el('dt',config.labels?.[k]||k.replaceAll('_',' ')));const dd=el('dd');if(k.includes('url')||k==='source'){dd.append(link('Open original source',String(v)));}else dd.textContent=typeof v==='object'&&!Array.isArray(v)?JSON.stringify(v,null,2):Array.isArray(v)&&typeof v[0]==='object'?JSON.stringify(v,null,2):textValue(v);dl.append(dd);}$('detail').append(dl);if(config.id==='contractpatterns'&&r.group_key){const linked=data.records.filter(x=>x.group_key===r.group_key).sort((a,b)=>(a.reporting_quarter||a.date).localeCompare(b.reporting_quarter||b.date));$('detail').append(el('h3','Potentially related disclosures'),el('p',r.link_status+' · reporting quarter does not necessarily date amendment approval.'));const table=el('table'),head=el('tr');for(const t of ['Reference','Type','Reporting quarter','Original value','Incremental amendment','Reported total'])head.append(el('th',t));table.append(head);for(const x of linked){const tr=el('tr');for(const k of ['reference','kind','reporting_quarter','original_value','amendment_value','reported_contract_value'])tr.append(el('td',textValue(x[k])));table.append(tr);}const wrap=el('div',undefined,'table-wrap');wrap.append(table);$('detail').append(wrap);}$('detail').scrollIntoView({behavior:'smooth',block:'nearest'});}
function choose({q='',facets=config.defaults||{},min='',max=''}={}) {
 Object.assign(state,{q,min,max,facets:{...facets}});
 $('query').value=q;
 for(const key of ['min','max']) $('control-'+key).value=state[key];
 makeControls();
 page=0;
 render();
 $('results').focus();
}
$('reset-search').onclick=()=>choose();
function example(label,selection){
 const b=el('button',label);
 b.type='button';
 b.onclick=()=>choose(selection);
 $('examples').append(b);
}
function growth(records){
 const rows=amendmentChanges(records,Number($('growth').value));
 const total=records.filter(r=>r.kind==='Amendment').length;
 const cash=v=>v.toLocaleString('en-CA',{style:'currency',currency:'CAD'});
 $('growth-count').textContent=rows.length.toLocaleString()+' matching increases among '+total.toLocaleString()+' amendment disclosures. Showing up to ten by dollar increase. A positive original amount and a reported total are required.';
 $('growth-rows').replaceChildren(...rows.slice(0,10).map(({r,percent,change})=>{
   const b=el('button',r.vendor+' · '+r.department);
   b.type='button';
   b.append(el('span',cash(r.original_value)+' → '+cash(r.reported_contract_value)),
     el('strong','+'+cash(change)+' · +'+percent.toLocaleString('en-CA',{maximumFractionDigits:1})+'%'),
     el('small',(r.reference||r.contract||'Disclosure')+' · Inspect record and source'));
   b.onclick=()=>{detail(r);$('detail').tabIndex=-1;$('detail').focus();};
   return b;
 }));
}
function render(){
 $('detail').hidden=true;
 $('detail').replaceChildren();

 const words=terms(state.q);
 const matches=words.length?data.records.filter(r=>words.every(w=>r._search.includes(w))):data.records;
 const filtered=filterRows(matches,{...state,q:''});
 growth(filtered);
 $('growth').onchange=()=>growth(filtered);
 $('wider').replaceChildren();
 if(state.q.trim()){
  if(!filtered.length) $('wider').append(matches.length?'Other filters exclude these matches. ':'No matching text in this capture. Older awards, unnamed products and other spellings can be missed. ');
  const share=el('a','Link to this text search in the latest capture');
  share.href='#'+new URLSearchParams({q:state.q.trim()});
  $('wider').append(share,' · ');
  $('wider').append(link('Search all published years for “'+state.q.trim()+'” on Open Government ↗','https://search.open.canada.ca/contracts/?'+new URLSearchParams({search_text:state.q.trim()})));
 }
 visible=present?present(filtered,state,data):filtered;const output=analyse(filtered,state,data);$('metrics').replaceChildren(...output.metrics.map(m=>{const a=el('article',undefined,'metric');a.append(el('span',m.label),el('strong',format(m.value)),el('small',m.note||''));return a;}));$('analysis').replaceChildren(...output.panels.map(panel));
 $('results').textContent=`${visible.length.toLocaleString()} displayed records · ${filtered.length.toLocaleString()} source records in this selection`;$('head').replaceChildren();const tr=el('tr');for(const c of config.columns)tr.append(el('th',c.label));$('head').append(tr);$('rows').replaceChildren();page=Math.max(0,Math.min(page,Math.ceil(visible.length/size)-1));for(const r of visible.slice(page*size,(page+1)*size)){const row=el('tr');config.columns.forEach((c,i)=>{const td=el('td');if(i===0){const b=el('button',textValue(r[c.key]));b.addEventListener('click',()=>detail(r));td.append(b);const note=evidence(r,state.q);if(note)td.append(el('small',note,'match-note'));}else td.textContent=c.money&&Number.isFinite(r[c.key])?'$'+format(r[c.key],2):c.percent&&Number.isFinite(r[c.key])?format(r[c.key],2)+'%':textValue(r[c.key]);row.append(td);});$('rows').append(row);}
 $('empty').hidden=Boolean(visible.length);$('previous').disabled=page===0;$('next').disabled=(page+1)*size>=visible.length;$('page').textContent=`Page ${page+1} of ${Math.max(1,Math.ceil(visible.length/size))}`;$('export').disabled=!visible.length;
}
async function loadJSON(path){const response=await fetch(path);if(!response.ok)throw new Error('Saved data unavailable');if(path.endsWith('.gz')){const stream=response.body.pipeThrough(new DecompressionStream('gzip'));return JSON.parse(await new Response(stream).text());}return response.json();}
async function expand(raw){
 const result={...raw,records:[...raw.records]};
 if(raw.source_shards){const shard=raw.source_shards.find(s=>s.province===state.province&&s.version===state.version);if(!shard)throw new Error('Province/version shard unavailable');result.records=await loadJSON('./'+shard.file);result.loaded_shard=shard;}
 if(raw.baseline_file){const baseline=await loadJSON(raw.baseline_file);result.records=[...baseline.records,...result.records];result.baseline=baseline;if(raw.observations_file){const observations=await loadJSON(raw.observations_file);result.records.push(...observations.filter(r=>(r.first_seen||r.reported_at)<=raw.captured_at).map(r=>({...r,series:'Collected reports'})));}}
 if(!result.records.some(r=>'comments_en' in r)){
  const directory='./archive/bilingual/';
  try{
   const index=await loadJSON(directory+'index.json');
   if(index.records_sha256===raw.records_sha256){
    const parts=await Promise.all(index.files.map(file=>loadJSON(directory+file)));
    const extra=Object.assign({},...parts);
    if(!result.records.every(r=>Object.hasOwn(extra,r.id)))throw Error('Incomplete bilingual supplement');
    result.records=result.records.map(r=>({...r,...extra[r.id]}));
    result.backfill=index.checked_at;
   }
  }catch{
   result.warnings=[...(result.warnings||[]),'Supplementary text could not load. Search is limited to the original snapshot. Reload to retry.'];
  }
 }
 result.records=result.records.map(r=>({...r,_search:indexRecord(r)}));
 return result;
}
async function reloadSelection(){const version=++loadVersion;
 $('examples').replaceChildren();$('scope').textContent='Loading examples…';
 for(const id of ['rows','analysis','metrics','results','wider','detail']) $(id).replaceChildren();
 $('detail').hidden=true;$('export').disabled=true;$('status').textContent='Loading selected saved dataset…';try{const raw=$('snapshot').value==='current'?current:await loadJSON('./'+$('snapshot').value);const expanded=await expand(raw);if(version!==loadVersion)return;data=expanded;makeControls();metadata();render();}catch(e){if(version===loadVersion)$('status').textContent='That saved selection could not be loaded. Try a different snapshot or province.';console.error(e);}}
function metadata(){
 showGroups(data);
 examples();
 $('status').textContent=`Sources checked ${data.checked_at?.replace('T',' ').slice(0,16)||data.captured_at?.slice(0,10)} UTC · snapshot ${data.captured_at?.slice(0,10)}`;$('coverage').textContent=data.coverage;$('notices').replaceChildren(...(data.warnings||[]).map(w=>el('p',w)));$('sources').replaceChildren(...data.sources.map(s=>{const li=el('li');li.append(link(s.label||new URL(s.url).hostname,s.url));if(s.updated)li.append(el('small',' · source dated '+s.updated));return li;}));
 const box=$('changes');
 box.replaceChildren();
 const c=summaryForCapture(history,data);
 if(!c){
  box.append(el('p','No verified comparison for this capture. Reload to check the archive index.'));
  return;
 }
 box.append(el('h3',c.initial?'First capture · baseline':c.captured_at.slice(0,10)+' · Selected capture'));
 if(!c.initial){
  box.append(el('p',`${format(c.added,0)} added · ${format(c.changed,0)} changed · ${format(c.removed,0)} absent since the preceding capture`));
  if(c.examples.length){
   const list=el('ul',undefined,'changes-list');
   for(const example of c.examples){
    const label=example.kind==='removed'?'absent':example.kind;
    list.append(el('li',label+' · '+example.id));
   }
   box.append(el('strong','Examples by department and disclosure reference'),list);
  }
 }
}
$('query').addEventListener('input',()=>{state.q=$('query').value;page=0;render();});$('previous').addEventListener('click',()=>{page--;render();});$('next').addEventListener('click',()=>{page++;render();});$('snapshot').addEventListener('change',async()=>{state.facets={...(config.defaults||{})};page=0;await reloadSelection();});
$('export').addEventListener('click',()=>{const u=URL.createObjectURL(new Blob([csv(visible,[...config.columns,...[...narrativeFields,'reference','source_url'].map(key=>({key,label:key.replaceAll('_',' ')}))])],{type:'text/csv;charset=utf-8'}));const a=link('CSV',u);a.href=u;a.download=config.id+'-filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});
function openSearch(){
 const q=new URLSearchParams(location.hash.slice(1)).get('q');
 if(!q || !data)return;
 if($('snapshot').value!=='current'){
  $('snapshot').value='current';
  reloadSelection().then(()=>choose({q}));
 }else choose({q});
}
window.addEventListener('hashchange',openSearch);
try{[current,history]=await Promise.all([loadJSON('./data/current.json'),loadJSON('./data/history.json?v=diary2')]);data=await expand(current);$('archive-count').textContent=history.length+' capture'+(history.length===1?'':'s');$('archive-date').textContent='Archive began '+history[0].captured_at.slice(0,10);for(const h of [...history].reverse()){const o=el('option',`${h.captured_at.replace('T',' ').slice(0,16)} UTC · ${h.count.toLocaleString()} records`);o.value=h.file;$('snapshot').append(o);}for(const h of [...history].reverse().slice(0,16)){if(!h.records_sha256)continue;const li=el('li');li.append(el('strong',h.captured_at.slice(0,10)),el('span',h.initial?'First captured baseline':`${h.added} added · ${h.changed} changed · ${h.removed} absent`),el('small',`${h.count.toLocaleString()} records`),link('Download capture','./'+h.file));$('history').append(li);}state.facets={...(config.defaults||{})};makeControls();metadata();render();openSearch();if(location.hash==="#contract-path")$("contract-path").scrollIntoView();}catch(e){$('status').textContent='The saved dataset could not be loaded. Try reloading or open the repository archive.';console.error(e);}

function examples(){
 $('examples').replaceChildren();
 const n=data.records.length;
 const full=data.backfill || data.records.some(r=>'comments_en' in r);
 $('scope').textContent='Search '+format(n,0)+' disclosures by contract date, '+data.window_start+' to '+data.window_end+'. Search covers suppliers, departments, references, dates, record types, reporting quarters and '+(full?'English and French descriptions and comments.':'English descriptions. This older capture has no comments.');
 if(data.backfill)$('scope').textContent+=' Comments and French descriptions were matched by department, reference and date on '+data.backfill.slice(0,10)+'.';
 const picks=['Adobe','Microsoft','Creative Cloud','cyber security','software','construction','translation'];
 let shown=0;
 for(const q of picks){
  const words=terms(q), count=data.records.reduce((n,r)=>n+Number(words.every(w=>r._search.includes(w))),0);
  if(count){example(q+' · '+format(count,0),{q});shown++;}
 }
 if(!shown && n) example(data.records[0].vendor,{q:data.records[0].vendor});
 $('example-note').textContent='Counts include product mentions under other suppliers. For example, Adobe licences may appear under a reseller. Each shortcut clears other filters. Open a vendor row for the wording and source.';
}

initRevisions(loadJSON);
