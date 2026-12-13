// Looser visitor search never changes the comparison key.
export const key = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function names(vendors, entries) {
  const registry = new Map();
  for (const entry of entries) {
    const k=key(entry[1]);
    registry.set(k,registry.has(k)?null:entry);
  }
  const matches=new Map();
  for (const label of Object.keys(vendors)) {
    const k=key(label);
    if (k.length<4 || !registry.get(k)) continue;
    const [id,org,n]=registry.get(k);
    if (!matches.has(id)) matches.set(id,{id,org,n,aliases:[],rows:[]});
    const item=matches.get(id);
    item.aliases.push(label);
    for (const data of vendors[label]) item.rows.push([...data,label]);
  }
  return [...matches.values()].sort((a,b)=>a.org.localeCompare(b.org,'en-CA'));
}
export function months(start,end,awards,reports) {
  if (start>end) return [];
  const groups=new Map();
  const day=new Date(start.slice(0,7)+'-01T00:00Z');
  while(day.toISOString().slice(0,10)<=end) {
    const month=day.toISOString().slice(0,7);
    day.setUTCMonth(day.getUTCMonth()+1);
    const last=new Date(day.getTime()-86400000).toISOString().slice(0,10);
    groups.set(month,{month,awards:[],reports:[],partial:month+'-01'<start || last>end});
  }
  for (const [type,data] of [['awards',awards],['reports',reports]]) {
    for (const r of data) if (r[0]>=start && r[0]<=end) groups.get(r[0].slice(0,7))[type].push(r);
  }
  return [...groups.values()];
}
