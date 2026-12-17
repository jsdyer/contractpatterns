export function fold(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
}
export const period = r => String(r.year || r.date.slice(0,7))
export const source = r => r.link ? 'https://www.usaspending.gov/award/'+encodeURIComponent(r.link)
  : 'https://search.open.canada.ca/contracts/?search_text='+encodeURIComponent(r.ref)
export const pair = r => JSON.stringify([r.buyerId || r.buyer,r.primeKey || ''])
export function index(rows) {
  return rows.map(r=>({...r, text:fold([r.name,r.buyer,r.buyerId,r.key,r.prime,r.primeKey,r.ref,r.award].join(' '))}))
}
export function matches(rows,q,buyer,when) {
  const terms = fold(q).split(' ')
  return rows.filter(r=>(!buyer||buyer===(r.buyerId||r.buyer))&&(!when||when===period(r))&&terms.every(x=>r.text.includes(x)))
}
export function group(rows,rank='value',by=r=>r.key) {
  const groups = new Map()
  for(const r of rows){
    const key=by(r)
    if(!groups.has(key)) groups.set(key,{key, name:r.name, cents:0, agencies:new Set(),rows:[]})
    const g=groups.get(key)
    g.agencies.add(r.buyerId||r.buyer)
    g.cents+=Math.round(r.value*100)
    g.rows.push(r)
  }
  for(const g of groups.values()){
    g.value=g.cents/100
    g.n=g.rows.length
    g.buyers=g.agencies.size
  }
  return [...groups.values()].sort((a,b)=>b[rank]-a[rank]||b.value-a.value||a.name.localeCompare(b.name))
}
function quote(x) {
  const s=String(x??'')
  return '"'+(/^[\s]*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'
}
export function csv(rows) {
  const lines=[['Buyer','Prime (US only)','Recipient','Reported recipient ID (US if available)','Date','Reference or subaward','Contract','Value','Currency','Source']]
  for(const r of rows) lines.push([r.buyer,r.prime,r.name,r.link && r.key!==r.name?r.key:'',r.date,r.ref,r.award,r.value,r.link?'USD':'CAD',source(r)])
  return lines.map(line=>line.map(quote).join(',')).join('\r\n')
}

// Only link to buyers supported by the other tools. The Canadian disclosure
// organization code does not identify a supplier, solicitation or grant.
const bidBuyers=new Set(('pwgsc-tpsgc dnd-mdn nrc-cnrc rcmp-grc ssc-spc nrcan-rncan '+
  'csc-scc dfo-mpo pc dfatd-maecd ec ic oag-bvg aafc-aac cic cfia-acia esdc-edsc '+
  'hc-sc tc irb-cisr cra-arc csa-asc elections').split(' '))
const grantCollections=new Map([
  ['pch','sport-support'],['cannor','northern-development'],
  ['casdo-ocena','accessibility-standards'],['pacifican','pacific-development']
])
export function agencyLinks(id) {
  const links=[]
  if(bidBuyers.has(id))links.push({
    label:'See this buyer’s tender notices in Bid Window',
    href:'https://coolcode.ca/bidwindow/?'+new URLSearchParams({buyer:'department:'+id})+'#matches'
  })
  if(grantCollections.has(id))links.push({
    label:id==='pch'?'Explore Sport Support grants in Grant Trail':'Explore this department’s grants in Grant Trail',
    href:'https://coolcode.ca/granttrail/#'+new URLSearchParams({collection:grantCollections.get(id)})
  })
  return links
}
