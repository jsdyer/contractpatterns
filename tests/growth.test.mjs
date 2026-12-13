import {test} from 'node:test';
import assert from 'node:assert/strict';
import {timelines,path,selectGroups} from '../web/growth.mjs';
const award = {kind:'Award',original_value:100,reported_contract_value:100,
  reporting_quarter:'2026-2027-Q1',reference:'A',vendor_key:'example',group_key:'dept|test'};
const add = (reference, amount, total, quarter='2026-2027-Q2')=>({
  ...award,kind:'Amendment',reference,amendment_value:amount,reported_contract_value:total,reporting_quarter:quarter
});
test('quarter takes precedence over original dates and ties reconcile to cents without summing totals',()=>{
  const p=path([award,add('B',-0.1,115.2),add('C',15.3,115.3),add('D',5,120.2,'2026-2027-Q3')]);
  assert.equal(p.parts[0].rows[0].row.reference,'C');
  assert.equal(p.parts[0].rows[1].delta,15.2);
  assert.equal(p.last,120.2);
  assert.equal(p.delta,20.2);
  assert.equal(p.percent,20.2);
});
test('duplicate references, missing vendors, mixed names and multiple awards cannot establish a timeline',()=>{
  const r=add('B',20,120);
  assert.equal(timelines([r,award]).length,1);
  for(const list of [[r],[award],[award,r,r],[award,r,{...award,reference:'C'}],
    [award,{...r,vendor_key:'other'}],[award,r].map(row=>({...row,vendor_key:'not reported'}))])
    assert.deepEqual(timelines(list),[]);
});
test('same-quarter ambiguity and inconsistent amounts or periods do not yield a latest comparison',()=>{
  const a=add('X',50,150);
  const b=add('Y',20,120);
  assert.equal(path([award,a,b]).parts[0].ambiguous,true);
  for(const rows of [[a,b],[{...a,original_value:110}],[{...a,reporting_quarter:null}],
    [add('C',10,110,'2025-2026-Q4')],[add('C',10,null)]]) {
    const group=path([award,...rows]);
    assert.equal(group.last,null);
    assert.equal(group.delta,null);
  }
});
test('negative and missing changes, reductions and zero bases retain their meaning',()=>{
  const p=path([award,add('B',-10,90)]);
  assert.equal(p.percent,-10);
  const z=path([{...award,original_value:0},{...add('Z',0,0),original_value:0}]);
  assert.equal(z.percent,null);
  assert.equal(z.delta,0);
  const missing=path([award,add('C',null,150)]);
  assert.equal(missing.parts[0].reconciled,false);
  assert.equal(missing.delta,50);
  assert.deepEqual(selectGroups([p,z,missing],'down'),[p]);
  assert.deepEqual(selectGroups([p,z,missing],'check'),[missing]);
});
