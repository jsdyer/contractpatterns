import {counts,sum} from './shared.mjs?v=compact1';
export const present=rows=>rows;
export function normalizeVendor(name){return String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
export function clusters(rows,days){
 const groups=new Map();
 for(const r of rows){if(r.kind!=='Award'||!r.vendor_key||!r.date)continue;const key=JSON.stringify([r.department,r.vendor_key]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 const result=[];
 for(const records of groups.values()){
  records.sort((a,b)=>a.date.localeCompare(b.date));const dates=records.map(r=>Date.parse(r.date));let right=0,furthest=-1;
  for(let left=0;left<records.length;left++){
   right=Math.max(right,left+1);while(right<records.length&&(dates[right]-dates[left])/86400000<=days)right++;
   // A later interval is a subset exactly when its right endpoint has not advanced.
   if(right-left<2||right<=furthest)continue;furthest=right;
   const set=records.slice(left,right);result.push({vendor:records[left].vendor,vendorKey:records[left].vendor_key,department:records[left].department,label:records[left].vendor+' · '+records[left].department,value:set.length,total:sum(set,'amount'),start:records[left].date,end:set.at(-1).date,ids:set.map(r=>r.id)});
  }
 }
 return result.sort((a,b)=>b.value-a.value||b.total-a.total);
}
// Clusters are ranked by award count, then by amount. Keep the first
// window per pair without removing any from the underlying calculations.
export function busiestPerPair(groups) {
 const seen=new Set();
 return groups.filter(group=>{
   const key=JSON.stringify([group.department,group.vendorKey]);
   if(seen.has(key))return false;
   seen.add(key);
   return true;
 });
}

// The month axis spans the capture even when a search has no matches.
export function byMonth(rows,start,end) {
 const months=new Map();
 for(let key=start.slice(0,7);key<=end.slice(0,7);) {
   months.set(key,{key,awards:0,amendments:0,other:0,count:0});
   const [year,month]=key.split('-').map(Number);
   key=month===12?(year+1)+'-01':year+'-'+String(month+1).padStart(2,'0');
 }
 for(const row of rows) {
   const item=months.get(row.date?.slice(0,7));
   if(!item)continue;
   item.count++;
   if(row.kind==='Award')item.awards++;
   else if(row.kind==='Amendment')item.amendments++;
   else item.other++;
 }
 return [...months.values()];
}

export function ordered(rows,key,descending) {
 if(!key)return rows;
 const collator=new Intl.Collator('en-CA',{numeric:true,sensitivity:'base'});
 return [...rows].sort((a,b)=>{
   const x=a[key], y=b[key];
   if(x==null||y==null)return (x==null)-(y==null);
   const diff=typeof x==='number'&&typeof y==='number'?x-y:collator.compare(x,y);
   return descending?-diff:diff;
 });
}
export function analyse(rows,state) {
 const awards=rows.filter(r=>r.kind==='Award');
 return {awards:awards.length,value:sum(awards,'amount'),
   amendments:rows.filter(r=>r.kind==='Amendment').length,
   departments:counts(rows,'department'),groups:clusters(awards,Number(state.days)||30)};
}

export const narrativeFields=['description','description_fr','comments_en','comments_fr','additional_comments_en','additional_comments_fr'];
const searchable=['vendor','department','department_id','contract','reference','date','kind','reporting_quarter',...narrativeFields];
export const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function indexRecord(row, cache){
 return searchable.map(k=>{
   const raw=row[k]??'';
   if(!cache||!raw)return fold(raw);
   if(!cache.has(raw))cache.set(raw,fold(raw));
   return cache.get(raw);
 }).join(' ');
}
export function terms(query){return fold(query).split(' ').filter(Boolean);}
export function evidence(row,query){
 const words=terms(query);
 for(const key of [...narrativeFields.slice(2),...narrativeFields.slice(0,2)]){
  const text=row[key];
  if(!text)continue;
  const word=words.find(w=>fold(text).includes(w));
  if(!word)continue;
  const i=Math.max(0,fold(text).indexOf(word)-65);
  return key.replaceAll('_',' ')+' · '+(i?'…':'')+text.slice(i,i+200)+(text.length>i+200?'…':'');
 }
 return '';
}

export function amendmentChanges(records,minPercent=0) {
  const rows=[];
  for(const r of records){
    if(r.kind!=='Amendment'||!Number.isFinite(r.original_value)||r.original_value<=0||!Number.isFinite(r.reported_contract_value))continue;
    const change=r.reported_contract_value-r.original_value;
    const percent=100*change/r.original_value;
    if(change>0 && percent>=minPercent)rows.push({r,change,percent});
  }
  return rows.sort((a,b)=>b.change-a.change);
}

export const pageSize=25;
export function starterCounts(index){
  const picks=['Adobe','Microsoft','Creative Cloud','cyber security','software','construction','translation'];
  const result=[];
  for(const q of picks){
    const words=terms(q);
    const count=index.reduce((n,s)=>n+Number(words.every(w=>s.includes(w))),0);
    if(count)result.push({q,count});
    if(result.length===4)break;
  }
  return result;
}
