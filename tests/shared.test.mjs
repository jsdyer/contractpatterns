import test from 'node:test';import assert from 'node:assert/strict';import {filterRows,csv,quantile,summaryForCapture} from '../web/shared.mjs';
test('filters preserve missing values and allow exact multi-value facets',()=>{const r=[{id:'a',tags:['BC','NS'],amount:0},{id:'b',tags:['BC'],amount:null}];assert.equal(filterRows(r,{facets:{tags:'NS'}}).length,1);assert.deepEqual(filterRows(r,{min:'0'}).map(r=>r.id),['a']);});
test('CSV escapes fields and neutralizes spreadsheet expressions',()=>{const out=csv([{name:'=SUM(1,2)',amount:-3}],[{key:'name',label:'Name'},{key:'amount',label:'Amount'}]);assert.match(out,/"'=SUM/);assert.match(out,/"-3"/);});
test('quantiles never treat missing readings as zero',()=>{assert.equal(quantile([null,10,20],.5),15);assert.equal(quantile([], .9),null);});
test('select the matched archive summary even when legacy totals and dates look plausible',()=>{
  const capture={captured_at:'2026-12-09',records_sha256:'verified',records:[{id:'a'},{id:'b'}],changes:{changed:2}};
  const item={captured_at:capture.captured_at,records_sha256:'verified',count:2,changed:0,examples:[]};
  const older={...item,captured_at:'2026-12-03',changed:1};
  assert.equal(summaryForCapture([item,older],capture).changed,0);
  for(const bad of [[],[older],[item,item],[{...item,count:3}],[{...item,records_sha256:'wrong'}],[{...item,examples:undefined}]])
    assert.equal(summaryForCapture(bad,capture),null);
});
