import {showGroups,initRevisions,jumpToPath} from './editions.mjs?v=explorer3';
import config from './config.mjs?v=explorer3';
import {filterRows,csv,textValue,format,summaryForCapture} from './shared.mjs?v=compact1';
import {loadJSON,loadTable} from './compact.mjs';
import {amendmentChanges,analyse,indexRecord,terms,evidence,narrativeFields,byMonth,ordered,busiestPerPair,pageSize,starterCounts} from './model.mjs?v=compact1';

const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
const link=(label,url)=>{
  const a=el('a',label);
  if(/^https:\/\//.test(url)||url.startsWith('./'))a.href=url;
  return a;
};
const cad=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const money=v=>Number.isFinite(v)?cad.format(v):'Not reported';
const count=n=>n.toLocaleString('en-CA');
const shortDate=v=>new Date(v.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
let opening,data,latest,revisions,history=[],visible=[],page=0,loadVersion=0,sortKey='',descending=false,month='',busy=true;
const previewing=()=>opening && data===opening;
const rowCount=()=>previewing()?opening.count:data.records.length;
const matchCount=()=>previewing()?opening.count:visible.length;
const size=pageSize,state={q:'',facets:{},min:'',max:'',days:'30'};
const views=[...$('views').querySelectorAll('a')];
let active='records',allWindows=false;
for(const key of ['eyebrow','intro','cadence'])$(key).textContent=config[key];
for(const p of config.method)$('explanation').append(el('p',p));
for(const r of config.related)$('related').append(link(r.label,r.url));
function view(id,scroll=false){
  if(!views.some(a=>a.hash==='#'+id))return;
  active=id;
  for(const a of views){
    const selected=a.hash==='#'+id;
    $(a.hash.slice(1)).hidden=!selected;
    if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const scoped=['records','analysis','increases'].includes(id);
  $('search-tools').hidden=!scoped;
  $('metrics').hidden=!scoped;
  $('control-days').parentElement.hidden=id!=='analysis';
  if(id==='revisions')revisions??=initRevisions(loadJSON);
  if(!busy && ['analysis','increases','contract-path'].includes(id))needRecords();
  if(output&&!busy){
    if(id==='analysis')patternPanel(output,filtered);
    if(id==='increases')growth();
    describeFilters();
  }
  $('export').title='All matching disclosures, including those on other pages';
  if(scroll)$('views').scrollIntoView({block:'start'});
}
function go(id,scroll=false){
  if(location.hash!=='#'+id)window.history.pushState(null,'','#'+id);
  view(id,scroll);
}
for(const a of views)a.onclick=event=>{
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();go(a.hash.slice(1),true);
};
function setOptions(select,values,first){
  select.replaceChildren(new Option(first,''));
  for(const v of values)select.append(new Option(textValue(v),textValue(v)));
}
function makeControls(){
  $('facets').replaceChildren();
  for(const f of config.facets){
    const label=el('label',f.label),select=el('select');
    select.id='filter-'+f.key;
    const values=(previewing()?opening.facets[f.key]:[...new Set(data.records.map(r=>r[f.key]))]).filter(Boolean).sort((a,b)=>String(a).localeCompare(String(b)));
    setOptions(select,values,'All '+({department:'departments',kind:'types',year:'years'})[f.key]);
    select.value=state.facets[f.key]||'';
    select.onchange=()=>{
      state.facets[f.key]=select.value;
      if(f.key==='year'&&select.value&&!month.startsWith(select.value))month='';
      page=0;render();
    };
    label.append(select);$('facets').append(label);
  }
}
for(const spec of config.controls){
  const label=el('label',spec.label),input=el(spec.options?'select':'input');
  input.id='control-'+spec.key;
  if(spec.options)for(const o of spec.options)input.append(new Option(o.label,o.value));
  else{input.type='number';input.step='0.01';input.placeholder='No limit';}
  input.value=state[spec.key];
  input.oninput=()=>{state[spec.key]=input.value;page=0;render();};
  label.append(input);$('extra-controls').append(label);
}
function reset(q=''){
  Object.assign(state,{q,min:'',max:'',facets:{},days:'30'});
  for(const select of $('facets').querySelectorAll('select'))select.value='';
  for(const spec of config.controls)$('control-'+spec.key).value=state[spec.key];
  $('query').value=q;$('growth').value='0';
  month='';page=0;sortKey='';descending=false;allWindows=false;
}
function search(q){
  reset(q);go('records');render();$('views').scrollIntoView({block:'start'});
}
$('reset-search').onclick=()=>{
  if(location.hash.startsWith('#q='))window.history.replaceState(null,'','#records');
  reset();
  if(!previewing()||latest)render();
  else if(active==='records')showOpening();
};
$('search').onsubmit=e=>{e.preventDefault();go('records',true);};
$('query').oninput=()=>{
  state.q=$('query').value;page=0;
  if(!['records','analysis','increases'].includes(active)||location.hash.startsWith('#q='))go('records');
  render();
};
function example(label,selection){
  const b=el('button',label);b.type='button';
  b.title='Search this capture and reset the other filters';
  b.onclick=()=>search(selection.q);$('examples').append(b);
}
function selectMonth(key){
  month=month===key?'':key;
  if(month&&state.facets.year&&!month.startsWith(state.facets.year)){
    state.facets.year='';$('filter-year').value='';
  }
  if(!['records','analysis','increases'].includes(active))go('records');
  page=0;render();
  $('monthly').querySelector('[data-month="'+key+'"]')?.focus({preventScroll:true});
}
$('clear-month').onclick=()=>selectMonth(month);
const monthName=key=>new Date(key+'-01T12:00:00Z').toLocaleDateString('en-CA',{month:'short',year:'numeric',timeZone:'UTC'});
function drawMonths(base){
  const months=previewing()?opening.months:byMonth(base,data.window_start,data.window_end);
  const max=Math.max(2,...months.map(m=>m.count));
  const caption=month?monthName(month)+' selected · Choose again to clear':
    shortDate(data.window_start)+' – '+shortDate(data.window_end)+' · Select a month to filter';
  const describe=m=>monthName(m.key)+' · '+count(m.count)+' rows · '+count(m.awards)+' awards · '+count(m.amendments)+' amendments · '+count(m.other)+' other';
  $('clear-month').hidden=!month;
  $('chart-info').textContent=caption;
  const axis=el('div',undefined,'ticks');
  axis.append(el('span',count(max)),el('span',count(max/2)),el('span','0'));
  axis.setAttribute('aria-hidden','true');
  const buttons=months.map((m,index)=>{
    const button=el('button',undefined,'month');
    button.type='button';button.dataset.month=m.key;
    button.setAttribute('aria-pressed',String(month===m.key));
    button.setAttribute('aria-label',describe(m));
    const bar=el('span',undefined,'column');
    for(const key of ['other','amendments','awards']){
      const part=el('span',undefined,key);
      part.style.height=(m[key]/max*100)+'%';
      if(m[key]&&m.count/max<0.012&&m[key]===Math.max(m.awards,m.amendments,m.other))part.style.minHeight='1px';
      bar.append(part);
    }
    const label=el('span',monthName(m.key).split(' ')[0].slice(0,3),'month-label');
    if(!index||m.key.endsWith('-01'))label.append(el('small','’'+m.key.slice(2,4)));
    button.append(bar,label);
    button.onfocus=button.onmouseenter=()=>{$('chart-info').textContent=describe(m);};
    button.onblur=button.onmouseleave=()=>{$('chart-info').textContent=caption;};
    button.onclick=()=>selectMonth(m.key);
    return button;
  });
  $('monthly').replaceChildren(axis,...buttons);
}
const dialog=$('record-dialog');
$('close-detail').onclick=()=>dialog.close();
function detail(row){
  if(needRecords(()=>{
    const i=visible.findIndex(r=>r.id===row.id);
    if(i>=0){
      $('rows').querySelectorAll('button')[i]?.focus({preventScroll:true});
      detail(visible[i]);
    }
  }))return;
  const block=$('detail');block.hidden=false;
  block.replaceChildren(el('h2',row.vendor||'Unnamed supplier'),el('p',row.department+' · '+row.date));
  const actions=el('div',undefined,'detail-actions');
  if(row.source_url)actions.append(link('Open federal disclosure',row.source_url));
  if(row.vendor)actions.append(link('Search Recipients for this supplier','./recipients/#'+new URLSearchParams({q:row.vendor})));
  const path=jumpToPath(row);if(path)actions.append(path);
  block.append(actions);
  const metrics=el('div',undefined,'values');
  for(const [key,name] of [['original_value','Original value'],['amendment_value','This amendment'],['reported_contract_value','Reported total']]){
    const cell=el('div');cell.append(el('span',name),el('strong',money(row[key])));metrics.append(cell);
  }
  block.append(metrics);
  if(row.kind==='Amendment')block.append(el('p','The reported total may include earlier changes. The contract date can refer to the original award.'));
  const dl=el('dl');
  for(const [key,v] of Object.entries(row)){
    if(v==null||v===''||key.startsWith('_')||['source_url','amount','original_value','amendment_value','reported_contract_value','group_key','vendor_key','id'].includes(key))continue;
    const label=({contract:'Procurement ID',kind:'Record type',date:'Contract date',reference:'Reference'})[key]||key.replaceAll('_',' ');
    dl.append(el('dt',label),el('dd',textValue(v)));
  }
  block.append(dl);
  if(row.group_key){
    const related=data.records.filter(r=>r.group_key===row.group_key).sort((a,b)=>(a.reporting_quarter||a.date).localeCompare(b.reporting_quarter||b.date));
    if(related.length>1){
      block.append(el('h3','Potentially related disclosures'),el('p','Same department and procurement ID in this capture. Verify the vendor and dates in each filing.'));
      const wrap=el('div',undefined,'table-wrap'),table=el('table'),head=el('tr');
      for(const t of ['Reference','Type','Reporting quarter','Original','Change','Reported total'])head.append(el('th',t));
      table.append(head);
      for(const item of related){
        const tr=el('tr'),ref=el('td');ref.append(link(item.reference,item.source_url));tr.append(ref);
        for(const key of ['kind','reporting_quarter','original_value','amendment_value','reported_contract_value'])tr.append(el('td',key.endsWith('_value')?money(item[key]):textValue(item[key])));
        table.append(tr);
      }
      wrap.append(table);block.append(wrap);
    }
  }
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function patternPanel(output,filtered){
  const groupPanel=el('section',undefined,'panel');
  groupPanel.append(el('h2','Repeated awards'),el('p','Same normalized supplier and department within '+state.days+' days. Windows can overlap. Check the individual records before drawing conclusions.'));
  const lookup=new Map(filtered.map(row=>[row.id,row]));
  const label=el('label',undefined,'window-setting'),checkbox=el('input');
  checkbox.type='checkbox';checkbox.id='all-windows';checkbox.checked=allWindows;
  label.append(checkbox,'Show all windows for each pair');
  const list=el('div'),status=el('p'),more=el('button','Show more windows','more');
  status.setAttribute('role','status');
  const pairs=busiestPerPair(output.groups);
  let offset=0,groups;
  function windowRow(group){
    const box=el('details'),summary=el('summary');
    summary.append(el('span',group.vendor),el('strong',count(group.value)+' awards'),el('small',group.department+' · '+group.start+' to '+group.end),el('small',money(group.total)));
    box.append(summary);
    box.ontoggle=()=>{
      if(!box.open||box.childElementCount>1)return;
      for(const id of group.ids){
        const record=lookup.get(id);
        const b=el('button',record.date+' · '+record.reference+' · '+money(record.amount));
        b.onclick=()=>detail(record);box.append(b);
      }
    };
    return box;
  }
  function appendBatch(){
    const next=groups.slice(offset,offset+15).map(windowRow);
    list.append(...next);
    offset+=next.length;
    more.hidden=offset===groups.length;
    status.textContent='Showing '+count(offset)+' of '+count(groups.length)+(allWindows?' windows, ranked by award count.':' pairs. Busiest window per pair by award count.');
    return next;
  }
  function refreshWindows(){
    offset=0;list.replaceChildren();
    groups=allWindows?output.groups:pairs;
    appendBatch();
  }
  checkbox.onchange=()=>{allWindows=checkbox.checked;refreshWindows();};
  more.onclick=()=>appendBatch()[0]?.querySelector('summary').focus();
  if(!output.groups.length)groupPanel.append(el('p','No repeated awards in this selection. Try a longer window or remove a filter.'));
  else{
    groupPanel.append(label,status,list,more);
    refreshWindows();
  }
  const buyers=el('section',undefined,'panel');
  buyers.append(el('h2','Departments'),el('p','Up to 12 departments by disclosure count. Select a department to see its records.'));
  for(const item of output.departments.slice(0,12)){
    const b=el('button',undefined,'rank'),track=el('span');
    track.style.width=(100*item.value/output.departments[0].value)+'%';
    b.append(el('span',item.label),el('strong',count(item.value)),track);
    b.onclick=()=>{
      $('filter-department').value=item.label;state.facets.department=item.label;page=0;go('records',true);render();
    };
    buyers.append(b);
  }
  $('analysis').replaceChildren(groupPanel,buyers);
}
function growth(){
  const rows=amendmentChanges(filtered,Number($('growth').value));
  $('growth-count').textContent=count(rows.length)+' qualifying increases. Showing up to ten by dollar increase. A positive original value and reported total are required.';
  $('growth-rows').replaceChildren(...rows.slice(0,10).map(({r,percent,change})=>{
    const b=el('button');
    b.append(el('strong',r.vendor),el('span',r.department),el('b','+'+money(change)+' · +'+format(percent)+'%'),
      el('span',money(r.original_value)+' → '+money(r.reported_contract_value)),el('small',r.reference+' · Inspect record'));
    b.onclick=()=>detail(r);
    return b;
  }));
}
$('growth').onchange=growth;
function metrics(output){
  const compact=new Intl.NumberFormat('en-CA',{notation:'compact',maximumFractionDigits:2});
  const values=[
    ['Disclosures',count(matchCount()),'of '+count(rowCount())+' in capture'],
    ['Award value · CAD','$'+compact.format(output.value),count(output.awards)+' award rows'],
    ['Amendments',count(output.amendments),'Separate filings'],
    ['Repeat windows',count(output.windows??output.groups.length),state.days+' days · same buyer and supplier']
  ];
  $('metrics').replaceChildren(...values.map(([label,value,note],index)=>{
    const cell=el('article',undefined,'metric'),title=el('strong',value);
    if(index===1){title.title=money(output.value)+' CAD';title.setAttribute('aria-label',title.title);}
    cell.append(el('span',label),title,el('small',note));return cell;
  }));
}
function table(){
  const tr=el('tr');
  for(const c of config.columns){
    const th=el('th'),b=el('button',c.label);
    th.scope='col';
    th.setAttribute('aria-sort',c.key===sortKey?(descending?'descending':'ascending'):'none');
    b.type='button';b.title='Sort by '+c.label;
    function sort(){
      descending=sortKey===c.key?!descending:['amount','date'].includes(c.key);
      sortKey=c.key;visible=ordered(filtered,sortKey,descending);page=0;table();
      $('head').querySelector('[aria-sort]:not([aria-sort="none"]) button').focus({preventScroll:true});
    }
    b.onclick=()=>{if(!needRecords(sort))sort();};
    th.append(b);tr.append(th);
  }
  $('head').replaceChildren(tr);
  const fragment=document.createDocumentFragment();
  page=Math.max(0,Math.min(page,Math.ceil(visible.length/size)-1));
  for(const r of visible.slice(page*size,(page+1)*size)){
    const row=el('tr');
    config.columns.forEach((c,i)=>{
      const td=el('td',undefined,'cell-'+c.key);
      td.dataset.label=c.label;
      if(i===0){
        const b=el('button',r.vendor||'Unnamed supplier');b.onclick=()=>detail(r);td.append(b);
        const note=evidence(r,state.q);if(note)td.append(el('small',note,'match-note'));
      }else if(c.key==='kind')td.append(el('span',r.kind,r.kind==='Award'?'award':r.kind==='Amendment'?'amend':'other'));
      else td.textContent=c.money?money(r[c.key]):textValue(r[c.key]);
      row.append(td);
    });
    fragment.append(row);
  }
  $('rows').replaceChildren(fragment);
  $('empty').hidden=!!visible.length;
  $('previous').disabled=!page;$('next').disabled=(page+1)*size>=matchCount();
  $('page').textContent=visible.length?'Page '+count(page+1)+' of '+count(Math.ceil(matchCount()/size)):'No pages';
  $('export').disabled=!visible.length;
}
let filtered=[],output;
function render(){
  if(busy||!data||needRecords())return;
  const words=terms(state.q);
  const matches=words.length?data.records.filter(r=>words.every(w=>r._search.includes(w))):data.records;
  const base=filterRows(matches,{...state,q:''});
  filtered=month?base.filter(row=>row.date?.slice(0,7)===month):base;
  drawMonths(base);
  visible=ordered(filtered,sortKey,descending);
  output=analyse(filtered,state);
  metrics(output);
  $('wider').replaceChildren();
  if(state.q.trim()){
    const share=el('a','Link to this text search');
    share.href='#'+new URLSearchParams({q:state.q.trim()});
    share.title='Text only in the latest capture, without other filters';
    const official=link('Search all years on Open Government','https://search.open.canada.ca/contracts/?'+new URLSearchParams({search_text:state.q.trim()}));
    official.className='external';
    $('wider').append(share,official,el('span','Product names may appear under resellers.'));
  }
  $('results').textContent=count(filtered.length)+' matching disclosures'+(month?' · '+monthName(month):'');
  describeFilters();
  table();
  if(active==='analysis')patternPanel(output,filtered);
  if(active==='increases')growth();
}
function describeFilters(){
  $('filter-note').textContent=state.min!==''&&state.max!==''&&+state.min>+state.max?'Minimum exceeds maximum.':
    previewing()?'Explore further to load all disclosures once ('+
      (typeof DecompressionStream==='undefined'?'full JSON':(opening.size/1e6).toFixed(1)+' MB compressed')+').':
    active==='records'?'Select a supplier to inspect a record.':'CSV includes every matching disclosure.';
}
function turnPage(direction){
  if(needRecords(()=>turnPage(direction)))return;
  page+=direction;table();
  $('results').focus({preventScroll:true});
  $('results').scrollIntoView({block:'start'});
}
$('previous').onclick=()=>turnPage(-1);
$('next').onclick=()=>turnPage(1);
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
 const cache=new Map();
 result.records=result.records.map(r=>({...r,_search:indexRecord(r,cache)}));
 return result;
}
function metadata(){
 if(!previewing())showGroups(data);
 $('snapshot').options[0].textContent='Latest · '+shortDate(opening.captured_at);
 document.querySelector('.receipt').hidden=$('snapshot').value!=='current';
 examples();
 $('status').textContent=`Sources checked ${data.checked_at?.replace('T',' ').slice(0,16)||data.captured_at?.slice(0,10)} UTC · snapshot ${data.captured_at?.slice(0,10)}`;$('coverage').textContent=data.coverage;$('notices').replaceChildren(...(data.warnings||[]).map(w=>el('p',w)));$('sources').replaceChildren(...data.sources.map(s=>{const li=el('li');li.append(link(s.label||new URL(s.url).hostname,s.url));if(s.updated)li.append(el('small',' · source dated '+s.updated));return li;}));
 const box=$('changes');
 box.replaceChildren();
 const c=summaryForCapture(history,data,rowCount());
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
function exportRows(){const u=URL.createObjectURL(new Blob([csv(visible,[...config.columns,...[...narrativeFields,'reference','source_url'].map(key=>({key,label:key.replaceAll('_',' ')}))])],{type:'text/csv;charset=utf-8'}));const a=link('CSV',u);a.href=u;a.download=config.id+'-filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('export').onclick=()=>{if(!needRecords(exportRows))exportRows();};
function examples(){
 $('examples').replaceChildren();
 const n=rowCount();
 const full=previewing()?opening.bilingual:data.backfill || data.records.some(r=>'comments_en' in r);
 $('scope').textContent='Search '+format(n,0)+' disclosures by contract date, '+data.window_start+' to '+data.window_end+'. Search covers suppliers, departments, references, dates, record types, reporting quarters and '+(full?'English and French descriptions and comments.':'English descriptions. This older capture has no comments.');
 if(data.backfill)$('scope').textContent+=' Comments and French descriptions were matched by department, reference and date on '+data.backfill.slice(0,10)+'.';
 const picks=previewing()?opening.examples:starterCounts(data.records.map(r=>r._search));
 for(const {q,count} of picks)example(q+' · '+format(count,0),{q});
 if(!picks.length && n)example(data.records[0].vendor,{q:data.records[0].vendor});
}
// The overview carries page one and exact whole-capture totals. No
// operation ever searches, sorts or exports just those 25 visible rows.
function fullCapture(){
  latest??=loadTable('./data/current','records',opening)
    .then(packet=>expand({...packet,checked_at:opening.checked_at}))
    .catch(error=>{latest=null;throw error;});
  return latest;
}

let intent=0;
function needRecords(after){
  if(busy)return true;
  if(!previewing())return false;
  const request=loadVersion, action=++intent, requestedView=active;
  const activeRequest=()=>request===loadVersion && action===intent;
  const status=$('load-state');
  status.hidden=false;
  status.textContent='Opening all '+count(opening.count)+' disclosures for local analysis…';
  $('results').textContent='Loading the full capture…';
  $('explorer').setAttribute('aria-busy','true');
  $('records').inert=true;
  fullCapture().then(expanded=>{
    // Typing during the transfer updates state. A later capture selection
    // or action supersedes an earlier one, even if that request arrives last.
    if(!activeRequest())return;
    data=expanded;
    loading('');
    showGroups(data);
    render();
    if(active===requestedView)after?.();
  },()=>{
    if(!activeRequest())return;
    status.textContent='The full capture could not load. Refresh if a new edition was published. ';
    const retry=el('button','Retry');
    retry.onclick=()=>needRecords(after);
    status.append(retry);
    $('explorer').removeAttribute('aria-busy');
    $('records').inert=false;
    $('results').textContent='Showing the original first page. Filters have not been applied.';
  });
  return true;
}

function loading(message){
  $('explorer').removeAttribute('aria-busy');
  $('records').inert=false;
  busy=!!message;
  $('load-state').hidden=!message;
  $('load-state').textContent=message;
  for(const k of ['query','reset-search','clear-month','growth','control-min','control-max','control-days','chain-query','chain-clear','chain-sort','chain-show'])$(k).disabled=busy;
  $('search').querySelector('button').disabled=busy;
  if(message){
    $('chart-info').textContent=message;
    $('previous').disabled=$('next').disabled=$('chain-pick').disabled=true;
    $('empty').hidden=$('clear-month').hidden=document.querySelector('.receipt').hidden=true;
    for(const k of ['chain-pick','chain-date','chain-count','growth-count','page','scope','coverage','status','notices','sources'])$(k).replaceChildren();
    for(const key of ['monthly','metrics','examples','rows','wider','analysis','growth-rows','chain-view','results','changes','facets','filter-note'])$(key).replaceChildren();
    $('export').disabled=true;
  }
}
function follow(){
  const hash=location.hash.slice(1);
  const params=new URLSearchParams(hash);
  if(params.has('q')){
    if(!data||busy)return;
    if($('snapshot').value!=='current'){
      $('snapshot').value='current';reloadSelection();return;
    }
    reset(params.get('q'));view('records');render();$('views').scrollIntoView();return;
  }
  if(['snapshot','method','query','explorer','search-tools'].includes(hash))return;
  const target=params.has('revision')?'revisions':hash==='history'?'snapshots':hash;
  const known=views.some(a=>a.hash==='#'+target);
  view(known?target:'records',known);
}
window.addEventListener('hashchange',follow);
async function reloadSelection(){
  const request=++loadVersion;
  loading('Loading saved disclosures…');
  try{
    const expanded=$('snapshot').value==='current'?await fullCapture():
      await expand(await loadJSON('./'+$('snapshot').value));
    if(request!==loadVersion)return;
    data=expanded;
    state.facets={};month='';page=0;
    makeControls();metadata();loading('');render();
    if(location.hash.startsWith('#q='))follow();
  }catch(error){
    if(request===loadVersion){
      loading('Could not load this capture. Choose a different one or refresh the page.');
      console.error(error);
    }
  }
}
$('snapshot').onchange=()=>{
  if(location.hash.startsWith('#q='))go('records');
  reloadSelection();
};
function showOpening(){
  data=opening;
  visible=opening.records;
  makeControls();metadata();loading('');
  drawMonths();metrics(opening.totals);
  $('results').textContent=count(opening.count)+' matching disclosures';
  table();describeFilters();
}

loading('Loading federal disclosures…');
view('records');
try{
  opening=await loadJSON('./data/overview.json');
  history=opening.history;
  $('capture-gzip').href='./'+history.at(-1).file;
  $('capture-gzip').hidden=false;
  if(!history.length||!summaryForCapture(history,opening,opening.count)||
    opening.records.length!==Math.min(opening.count,size))throw Error('Incomplete opening data');
  $('archive-count').textContent=history.length+' saved captures';
  $('archive-date').textContent='Archive began '+shortDate(history[0].captured_at);
  for(const h of [...history].reverse()){
    if(h.captured_at!==opening.captured_at)$('snapshot').append(new Option(h.captured_at.replace('T',' ').slice(0,16)+' UTC · '+count(h.count)+' rows',h.file));
    if(!h.records_sha256)continue;
    const li=el('li');
    li.append(el('strong',shortDate(h.captured_at)),el('span',h.initial?'First saved baseline':count(h.added)+' added · '+count(h.changed)+' changed · '+count(h.removed)+' absent'),el('small',count(h.count)+' records'),link('Download capture','./'+h.file));
    $('history').append(li);
  }
  showOpening();
  follow();
}catch(error){
  loading('Unable to load disclosures. Refresh or check the source archive.');console.error(error);
}
