import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeVendor,clusters} from '../web/model.mjs';
test('normalization is exact punctuation/case folding, not corporate identity matching',()=>{assert.equal(normalizeVendor('Acme, INC.'),'acme inc');assert.notEqual(normalizeVendor('Acme Ltd'),normalizeVendor('Acme Inc'));});
test('cluster windows exclude amendments and do not cross departments',()=>{const rows=[{id:'1',vendor:'A',vendor_key:'a',department:'X',kind:'Award',date:'2026-01-01',amount:10},{id:'2',vendor:'A',vendor_key:'a',department:'X',kind:'Award',date:'2026-01-08',amount:20},{id:'3',vendor:'A',vendor_key:'a',department:'X',kind:'Amendment',date:'2026-01-02',amount:100},{id:'4',vendor:'A',vendor_key:'a',department:'Y',kind:'Award',date:'2026-01-02',amount:40}];assert.equal(clusters(rows,7)[0].value,2);assert.equal(clusters(rows,7)[0].total,30);assert.equal(clusters(rows,6).length,0);});

test('maximal sliding windows retain overlaps but suppress contained subsets',()=>{const rows=[1,2,5,8].map((d,i)=>({id:String(i),vendor:'A',vendor_key:'a',department:'X',kind:'Award',date:'2026-01-'+String(d).padStart(2,'0'),amount:1}));const windows=clusters(rows,4);assert.deepEqual(windows.map(w=>w.ids),[['0','1','2'],['2','3']]);});

import {indexRecord,terms,evidence} from '../web/model.mjs';
test('find products under resellers in both languages and show the matching field',()=>{
 const row={vendor:'Softchoice',additional_comments_fr:'Renouvellement de licences Adobe créatives'};
 assert.ok(terms('SOFTCHOICE Adobe creatives').every(w=>indexRecord(row).includes(w)));
 assert.match(evidence(row,'Adobe'),/additional comments fr.*Adobe/);
 assert.equal(evidence({vendor:'Other'},'Adobe'),'');
});

import {amendmentChanges} from '../web/model.mjs';
test('rank individual disclosures without summing repeated procurement IDs',()=>{
 const a={kind:'Amendment',original_value:100,reported_contract_value:200,amendment_value:4};
 assert.deepEqual(amendmentChanges([a,{...a,original_value:0},{...a,reported_contract_value:null},{...a,kind:'Award'},{...a,reported_contract_value:199}],100),[{r:a,change:100,percent:100}]);
});
