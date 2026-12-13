import {names, months} from './model.mjs';
import {fold, source} from '../recipients/model.mjs';
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const formatter = new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const filing='https://lobbycanada.gc.ca/app/secure/ocl/lrs/do/cmmLgPblcVw?comlogId=';
const cache=new Map();
let ticket=0, matches, current, reg, contracts, start, end;
const get=async url=>{
  const response=await fetch(url);
  if (!response.ok) throw Error();
  return response.json();
};
function add(parent,tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}
function ledger(target, rows, isReport) {
  const root=$(target);
  root.replaceChildren();
  add(root,'strong',rows.length+' matching records');
  const list=add(root,'div','');
  let at=0;
  const more=add(root,'button','Show more records');
  function draw() {
    for (const row of rows.slice(at,at+10)) {
      const article=add(list,'article','');
      if (isReport) {
        const [date,id,offices,topics]=row;
        add(article,'b',date);
        add(article,'div',offices.map(x=>reg.institutions[x]).join(' · ')||'No institution listed');
        add(article,'small',topics.map(x=>reg.subjects[x]).join(' · ')||'No subject listed');
        add(article,'a','Report '+id+' ↗').href=filing+encodeURIComponent(id);
      } else {
        const [date,buyer,ref,amount,amended,name]=row;
        add(article,'b',date+' · '+(amended?'Amendment':'Award'));
        add(article,'div',contracts.buyers[buyer]);
        add(article,'small',name+' · '+(Number.isFinite(amount)?formatter.format(amount):'Amount unavailable'));
        add(article,'a','Find '+ref+' ↗').href=source({ref});
      }
    }
    at+=10;
    more.hidden=at>=rows.length;
  }
  more.onclick=draw;
  draw();
}
function choose(groups, period) {
  const group=groups.find(row=>row.month===period)||groups[0];
  const query=new URLSearchParams({org:current.id});
  if (group.month) query.set('month',group.month);
  $('share').href='?'+query;
  history.replaceState(null,'','?'+query);
  for (const button of $('months').children) button.setAttribute('aria-pressed',button.value===group.month);
  ledger('awards',group.awards,false);
  ledger('reports',group.reports,true);
  $('status').textContent=matches.length+' shared names in these editions. Showing '+(group.month||'the whole comparison period')+'.';
}
async function show(period='') {
  const version=++ticket;
  $('results').hidden=true;
  current=matches.find(r=>String(r.id)===$('org').value);
  if (!current) return;
  $('status').textContent='Opening public reports…';
  try {
    const bucket=current.id%reg.buckets;
    if (!cache.has(bucket)) {
      const batch=await get('/lobbytrail/data/'+bucket+'.json');
      if (version!==ticket) return;
      cache.set(bucket,batch);
    }
    const reports=cache.get(bucket)[current.id];
    if (!reports || reports.length!==current.n) throw Error('Edition changed');
    const parts=months(start,end,current.rows,reports);
    const all={month:'',awards:[],reports:[]};
    for (const row of parts) {
      all.awards.push(...row.awards);
      all.reports.push(...row.reports);
    }
    all.awards.sort((a,b)=>b[0].localeCompare(a[0]));
    all.reports.sort((a,b)=>b[0].localeCompare(a[0]));
    const groups=[all,...parts];
    $('heading').textContent=current.org;
    $('names').textContent='Vendor names · '+current.aliases.join(' / ')+' · Lobby Trail ID '+current.id;
    $('trail').href='https://coolcode.ca/lobbytrail/#org='+current.id;
    const changes=all.awards.filter(r=>r[4]).length;
    $('totals').textContent=start+' to '+end+' · '+(all.awards.length-changes)+' awards · '+changes+' amendments · '+all.reports.length+' communication reports.';
    const maximum=Math.max(1,...parts.flatMap(r=>[r.awards.length,r.reports.length]));
    $('months').replaceChildren();
    for (const group of groups) {
      const btn=add($('months'),'button','');
      btn.value=group.month;
      const label=group.month ? group.month+(group.partial?' *':'') : 'All dates';
      add(btn,'span',label);
      add(btn,'small',group.awards.length+' / '+group.reports.length);
      btn.setAttribute('aria-label',label+' · '+group.awards.length+' contracts and amendments, '+group.reports.length+' communication reports');
      if (group.month) {
        for (const events of [group.awards,group.reports]) add(btn,'i','').style.width=(100*events.length/maximum)+'%';
      }
      btn.onclick=()=>choose(groups,group.month);
    }
    $('results').hidden=false;
    choose(groups,period);
  } catch {
    if (version===ticket) $('status').textContent='The matching group of reports is unavailable or the register changed. Reload the comparison or open Lobby Trail below.';
  }
}
function options() {
  const terms=fold($('find').value).split(' ');
  const list=matches.filter(row=>terms.every(term=>fold(row.org).includes(term)));
  $('org').replaceChildren(new Option('Choose a name ('+list.length+')',''), ...list.map(row=>new Option(row.org,row.id)));
  $('results').hidden=true;
  ++ticket;
  $('status').textContent=list.length ? 'Choose one of '+list.length+' matching names.' : 'No exact shared names match this search. Try part of an organization name or open the registers separately.';
  if (list.length===1) {
    $('org').value=list[0].id;
    show();
  }
}
async function load() {
  [reg,contracts]=await Promise.all([get('/lobbytrail/index.json'),get('../data/vendor-register.json')]);
  start=[reg.from,contracts.start].sort().at(-1);
  end=[reg.to,contracts.end].sort()[0];
  if (start>end) {
    $('status').textContent='The two saved date ranges no longer overlap. Use the individual registers.';
    return;
  }
  $('edition').textContent='Contracts saved '+contracts.checked+' · Lobby Trail source dated '+reg.sourceDate+
    '. We compare only records within the shared window '+start+' to '+end+'.';
  matches=names(contracts.names,reg.entries);
  $('find').oninput=options;
  $('org').onchange=()=>{if (!$('org').value) options(); else show();};
  options();
  if (matches.length>1) {
    const id=params.get('org')||'5145';
    if (!matches.some(r=>String(r.id)===id)&&params.has('org')) {
      $('status').textContent='The selected name is missing from one of the current editions. Try another name.';
      return;
    }
    $('org').value=matches.some(r=>String(r.id)===id)?id:matches[0].id;
    show(params.get('month')||'');
  }
}
load().catch(()=>{$('status').textContent='Could not load both indexes. Refresh the page or try the individual registers below.';});
