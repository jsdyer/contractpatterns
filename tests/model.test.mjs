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

import {byMonth,ordered,analyse} from '../web/model.mjs';
test('contract months cross a year boundary, retain empty months and count all types',()=>{
 const months=byMonth([
  {kind:'Award',date:'2025-12-31'},
  {kind:'Amendment',date:'2026-02-01',amount:-25},
  {kind:'Standing offer / supply arrangement',date:'2026-02-05'}
 ],'2025-12-15','2026-02-19');
 assert.deepEqual(months,[
  {key:'2025-12',count:1,awards:1,amendments:0,other:0},
  {key:'2026-01',count:0,awards:0,amendments:0,other:0},
  {key:'2026-02',count:2,awards:0,amendments:1,other:1}
 ]);
});
test('ordering keeps missing values last and leaves the input order intact',()=>{
 const data=[null,20,3,-1].map(amount=>({amount}));
 assert.deepEqual(ordered(data,'amount',false).map(r=>r.amount),[-1,3,20,null]);
 assert.deepEqual(ordered(data,'amount',true).map(r=>r.amount),[20,3,-1,null]);
 assert.deepEqual(data.map(r=>r.amount),[null,20,3,-1]);
 assert.equal(ordered(data,''),data);
});
test('repeated award links use only awards and totals never include cumulative amendments',()=>{
 const row={vendor:'Réseau',vendor_key:'reseau',department:'X',date:'2026-04-09',amount:20,kind:'Award'};
 const data=[{...row,id:'a'},{...row,id:'b'},{...row,id:'c',kind:'Amendment',reported_contract_value:100}];
 const result=analyse(data,{days:'7'});
 assert.equal(result.value,40);
 assert.equal(result.awards,2);
 assert.equal(result.amendments,1);
 assert.equal(result.groups[0].vendor,'Réseau');
 assert.deepEqual(result.groups[0].ids,['a','b']);
 const cache=new Map();
 for(const r of data)assert.equal(indexRecord(r,cache),indexRecord(r));
});

import {busiestPerPair} from '../web/model.mjs';
test('repeat list takes the busiest window per normalized supplier and buyer, preserving the full ranking',()=>{
 const pair={vendorKey:'resort',department:'A'};
 const groups=[{...pair,value:10},{...pair,value:9},{...pair,department:'B',value:7},{...pair,vendorKey:'other',value:2}];
 assert.deepEqual(busiestPerPair(groups).map(x=>x.value),[10,7,2]);
 assert.equal(groups.length,4);
});
