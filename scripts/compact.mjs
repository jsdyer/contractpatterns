// Run offline at build time with the same formulas and analytical model as the app.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {analyse,byMonth,indexRecord,starterCounts,pageSize} from '../web/model.mjs';
import {formulas,unpack} from '../web/compact.mjs';
import config from '../web/config.mjs';

const dir=process.argv[2];
const read=file=>JSON.parse(readFileSync(join(dir,file)));
function publish(file,bytes,limit){
  console.log(file,bytes.length,'bytes (budget',limit+')');
  if(bytes.length>limit)throw Error(file+' exceeds the browser size budget. Inspect the new capture.');
  writeFileSync(join(dir,file),bytes);
}
function column(rows,key){
  if(Object.hasOwn(formulas,key)&&rows.every(r=>formulas[key](r)===r[key]))return {key,derive:true};
  const values=rows.map(r=>r[key]);
  const codes=new Map();
  for(const value of values)if(!codes.has(value))codes.set(value,codes.size);
  if(codes.size<rows.length*0.6 && values.some(v=>typeof v==='string')){
    return {key,values:values.map(v=>codes.get(v)),table:[...codes.keys()]};
  }
  return {key,values};
}
function pack(name,key,rows,meta,limit,digest){
  const keys=Object.keys(rows[0]||{});
  const columns=keys.map(field=>column(rows,field));
  const bytes=gzipSync(JSON.stringify({version:1,key,digest,meta,count:rows.length,columns}));
  const restored=unpack(JSON.parse(gunzipSync(bytes)));
  // A new source column, a lost null or a different link must fail publication.
  rows.forEach((row,i)=>{
    if(Object.keys(row).length!==keys.length||keys.some(k=>row[k]!==restored[i][k]))
      throw Error('Lossy column encoding in '+name+' at row '+i);
  });
  publish(name+'.columns.json.gz',bytes,limit);
  return bytes.length;
}

const {rows,...recipients}=read('recipients.json');
pack('recipients','rows',rows,recipients,1_850_000);
const {records,changes,source_pages,...meta}=read('current.json');
const size=pack('current','records',records,meta,3_900_000,meta.records_sha256);
const {awards,value,amendments,groups}=analyse(records,{days:'30'});
const cache=new Map();
const preview={
  ...meta,count:records.length,size,
  records:records.slice(0,pageSize).map(row=>Object.fromEntries(
    ['id',...config.columns.map(c=>c.key)].map(k=>[k,row[k]]))),
  facets:Object.fromEntries(config.facets.map(({key})=>[key,[...new Set(records.map(r=>r[key]))]])),
  bilingual:records.some(r=>'comments_en' in r),
  examples:starterCounts(records.map(r=>indexRecord(r,cache))),
  months:byMonth(records,meta.window_start,meta.window_end),
  totals:{awards,value,amendments,windows:groups.length},
  history:read('history.json').map(({captured_at,file,count,records_sha256,initial,added,removed,changed,examples})=>
    ({captured_at,file,count,records_sha256,initial,added,removed,changed,examples}))
};
// Reserve space for the append-only diary. A per-edition allowance avoids
// blocking a normal weekly release just because the archive grew by one.
publish('overview.json',Buffer.from(JSON.stringify(preview)+'\n'),30_000+1_500*preview.history.length);
