// Version 1. The offline build verifies each derived field against the capture.
// Any column that cannot be derived exactly travels with the rest of the data.
import {normalizeVendor} from './model.mjs?v=compact1';

export const formulas = {
  id: r=>r.department_id+'|'+r.reference,
  year: r=>r.date.slice(0,4),
  amount: r=>r.kind==='Award'?r.original_value:r.kind==='Amendment'?r.amendment_value:r.reported_contract_value,
  group_key: r=>r.contract==='Not reported'||['N/A','NA','NONE','UNKNOWN','TBD','0','-'].includes(r.contract.toUpperCase())
    ?null:r.department_id+'|'+r.contract,
  source_url: r=>'https://search.open.canada.ca/contracts/?search_text='+
    encodeURIComponent(r.reference).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16)).replaceAll('%20','+'),
  vendor_key:r=>normalizeVendor(r.vendor),
  key:r=>normalizeVendor(r.name)
};

export function unpack(packet){
  const {version,count,columns}=packet;
  if(version!==1 || !Number.isSafeInteger(count) || count<0 || !Array.isArray(columns))
    throw Error('Invalid disclosure data');
  const rows=Array.from({length:count},()=>({}));
  const derived=[];
  for(const {key,values,table,derive} of columns){
    if(typeof key!=='string'|| !/^[a-zA-Z][a-zA-Z_]*$/.test(key)||key==='constructor')throw Error('Unknown field');
    if(derive){
      if(!Object.hasOwn(formulas,key))throw Error('Unknown derived field');
      for(const row of rows)row[key]=undefined;
      derived.push(key);
      continue;
    }
    if(!Array.isArray(values)||values.length!==count)throw Error('Incomplete disclosure column');
    for(let i=0;i<count;i++){
      const value=table?table[values[i]]:values[i];
      if(value===undefined)throw Error('Incomplete disclosure dictionary');
      rows[i][key]=value;
    }
  }
  for(const key of derived){
    const fn=formulas[key];
    for(const row of rows)row[key]=fn(row);
  }
  return rows;
}

export async function loadJSON(path){
  const response=await fetch(path,{referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Saved data unavailable');
  if(!path.split('?')[0].endsWith('.gz'))return response.json();
  // Some hosts unwrap gzip themselves. Inspect the bytes before decoding.
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]!==0x1f||bytes[1]!==0x8b)return JSON.parse(new TextDecoder().decode(bytes));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

export async function loadTable(base,key,expected){
  const suffix=expected?'?v='+expected.records_sha256:'';
  if(typeof DecompressionStream==='undefined'){
    const full=await loadJSON(base+'.json'+suffix);
    if(expected && (full.records_sha256!==expected.records_sha256 || full.records.length!==expected.count))
      throw Error('Capture changed');
    return full;
  }
  const packet=await loadJSON(base+'.columns.json.gz'+suffix);
  if(packet.key!==key || (expected && (packet.digest!==expected.records_sha256 || packet.count!==expected.count)))
    throw Error('Capture changed');
  return {...packet.meta,[key]:unpack(packet)};
}
