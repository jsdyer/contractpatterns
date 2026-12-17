import test from 'node:test'
import assert from 'node:assert/strict'
import {index,group,matches,period,csv,source,pair} from '../web/recipients/model.mjs'
const sample=index([
  {name:'Énergie',key:'energie',buyer:'A',buyerId:'a',value:1.12,date:'2026-02-04',ref:'1/A'},
  {name:'Energie',key:'energie',buyer:'B',buyerId:'b',value:2.98,date:'2026-02-05',ref:'2'},
  {name:'=X',key:'x',buyer:'B',buyerId:'b',value:44,date:'2026-03-01',ref:'3'}
])
test('Recipient ranks, distinct buyers, exact cents and month slicing',()=>{
  const [a,b]=group(sample,'buyers')
  assert.equal(a.buyers,2)
  assert.equal(b.buyers,1)
  assert.equal(a.value,4.1)
  assert.equal(group(sample,'value')[0].key,'x')
  assert.equal(matches(sample,'energie','b','2026-02').length,1)
  assert.equal(matches(sample,'energie','b','2026-03').length,0)
  assert.match(csv(sample),/"'=X"/)
  assert.match(source(sample[0]),/1%2FA/)
})
test('US paths keep different primes separate for the same agency',()=>{
  const r={...sample[0],prime:'Co',primeKey:'1',year:2026,link:'CONT_1'}
  assert.equal(period(r),'2026')
  assert.equal(group([r,{...r,primeKey:'2'}],'value',pair).length,2)
  assert.equal(source(r),'https://www.usaspending.gov/award/CONT_1')
  assert.match(csv([r]),/"USD"/)
})

import {agencyLinks} from '../web/recipients/model.mjs'
test('Canadian department links carry only codes, never the vendor or award',()=>{
  assert.equal(agencyLinks('ssc-spc')[0].href,'https://coolcode.ca/bidwindow/?buyer=department%3Assc-spc#matches')
  assert.equal(agencyLinks('pch')[0].href,'https://coolcode.ca/granttrail/#collection=sport-support')
  assert.match(agencyLinks('pch')[0].label,/Sport Support/)
  assert.deepEqual(agencyLinks('pCh'),[])
  assert.deepEqual(agencyLinks('pc&vendor=example'),[])
})
