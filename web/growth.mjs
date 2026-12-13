// Work in integer cents. Keep each disclosed total independent of every other total.
const cents = value => Number.isFinite(value) ? Math.round(value * 100) : null;
function period(row) {
  const key = row.reporting_quarter;
  const match = /^(\d{4})-(\d{4})-Q[1-4]$/.exec(key);
  return match && +match[2] === +match[1]+1 ? key : '';
}
export function timelines(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.group_key) continue;
    if (!by.has(r.group_key)) by.set(r.group_key, []);
    by.get(r.group_key).push(r);
  }
  return [...by.values()].filter(group =>
    group.length>1 && group.filter(r=>r.kind==='Award').length===1 &&
    group.every(r => r.vendor_key && r.vendor_key!=='not reported' &&
      r.vendor_key===group[0].vendor_key && ['Award','Amendment'].includes(r.kind)) &&
    new Set(group.map(r=>r.reference)).size===group.length
  );
}

function comparisons(base, current) {
  if (base==null || current==null) return {delta:null, percent:null};
  return {delta:(current-base)/100, percent:base>0?100*(current-base)/base:null};
}

// A quarter can contain several amendments. Accept a possible ordering only when
// each step has one unique successor, and the whole quarter reconciles to cents.
function reconcile(rows, start) {
  let prior = start;
  const rest = [...rows], ordered=[];
  while (rest.length) {
    if (prior==null) return null;
    const candidates = rest.filter(r => Number.isFinite(r.amendment_value) &&
      prior + cents(r.amendment_value) === cents(r.reported_contract_value));
    if (candidates.length!==1) return null;
    ordered.push(candidates[0]);
    prior=cents(candidates[0].reported_contract_value);
    rest.splice(rest.indexOf(candidates[0]),1);
  }
  return ordered;
}

export function path(rows) {
  const award=rows.find(r=>r.kind==='Award');
  const base=cents(award.original_value);
  const amendments=rows.filter(r=>r.kind==='Amendment');
  const quarters=new Map();
  for (const item of amendments) {
    const key=period(item) || 'Unknown quarter';
    if (!quarters.has(key)) quarters.set(key,[]);
    quarters.get(key).push(item);
  }
  const inconsistent = rows.some(r=>r.original_value!=null && base!=null && cents(r.original_value)!==base);
  const missingTime = !period(award) || amendments.some(r=>!period(r) || period(r)<period(award));
  const parts = [];
  let prior=base;
  for (const quarter of [...quarters.keys()].sort()) {
    const records=quarters.get(quarter);
    const order = missingTime || inconsistent ? null : reconcile(records,prior);
    const items = order || records.slice().sort((a,b)=>a.reference.localeCompare(b.reference));
    const ambiguous = items.length>1 && !order;
    prior = ambiguous ? null : cents(items.at(-1).reported_contract_value);
    parts.push({
      quarter, ambiguous, reconciled: Boolean(order),
      rows:items.map(row=>({row,...comparisons(inconsistent?null:base,cents(row.reported_contract_value))}))
    });
  }
  const last = missingTime || inconsistent ? null : prior;
  return {id:award.group_key, award, parts, count:amendments.length, last:last==null?null:last/100,
    missingTime, inconsistent,...comparisons(base,last)};
}

export function selectGroups(items, mode) {
  const chosen = items.filter(g=>
    mode==='multi' ? g.count>1 :
    mode==='up' ? g.delta>0 :
    mode==='down' ? g.delta<0 :
    mode==='rate' ? g.percent>0 :
    mode==='check' ? g.inconsistent || g.missingTime || g.parts.some(p=>!p.reconciled) : true);
  return chosen.sort((a,b)=>{
    const d = mode==='up' ? b.delta-a.delta : mode==='down' ? a.delta-b.delta :
      mode==='rate' ? b.percent-a.percent : b.count-a.count;
    return d || a.id.localeCompare(b.id);
  });
}
