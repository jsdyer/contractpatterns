import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {loadJSON,loadTable,unpack} from '../web/compact.mjs';
import {starterCounts} from '../web/model.mjs';

const packet={
  version:1,key:'records',count:2,digest:'ab12',meta:{checked_at:'2026-12-23'},
  columns:[
    {key:'id',derive:true},
    {key:'reference',values:['A 2','B+3']},
    {key:'source_url',derive:true},
    {key:'department_id',table:['a'],values:[0,0]},
    {key:'vendor',values:['Été & Fils','Other']},
    {key:'vendor_key',derive:true},
    {key:'amount',values:[null,0]}
  ]
};
test('column decoding preserves field order, zero, null, accents and reference links',()=>{
  const rows=unpack(packet);
  assert.deepEqual(Object.keys(rows[0]),packet.columns.map(c=>c.key));
  assert.deepEqual(rows.map(r=>[r.id,r.vendor,r.vendor_key,r.amount]),[
    ['a|A 2','Été & Fils','ete fils',null],['a|B+3','Other','other',0]]);
  assert.ok(rows[0].source_url.endsWith('=A+2'));
  assert.ok(rows[1].source_url.endsWith('=B%2B3'));
});
test('reject incomplete data instead of displaying a partial disclosure table',()=>{
  assert.throws(()=>unpack({...packet,count:3}),/Incomplete/);
  assert.throws(()=>unpack({...packet,version:0}),/Invalid/);
  assert.throws(()=>unpack({...packet,columns:[{key:'ref',table:['a'],values:[0,1]}]}),/dictionary/);
  assert.throws(()=>unpack({...packet,columns:[{key:'__proto__',values:[]}]}),/Unknown/);
});
test('read raw and transparently decompressed files, and reject a stale replacement',async t=>{
  const raw=JSON.stringify(packet);
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(gzipSync(raw)));
  const expected={count:2,records_sha256:'ab12'};
  const result=await loadTable('./data/current','records',expected);
  assert.deepEqual(result.records,unpack(packet));
  assert.equal(result.checked_at,'2026-12-23');
  assert.equal(fetch.mock.calls[0].arguments[0],'./data/current.columns.json.gz?v=ab12');
  fetch.mock.mockImplementation(async()=>new Response(raw));
  assert.deepEqual(await loadJSON('index.json.gz'),packet);
  await assert.rejects(loadTable('test','records',{...expected,records_sha256:'different'}),/changed/);
  await assert.rejects(loadTable('test','rows'),/changed/);
  fetch.mock.mockImplementation(async()=>new Response('',{status:404}));
  await assert.rejects(loadJSON('index.json.gz'),/unavailable/);
});
test('starter examples count all matches in the same search index used by the browser',()=>{
  assert.deepEqual(starterCounts(['adobe cloud creative','microsoft','adobe']),[
    {q:'Adobe',count:2},{q:'Microsoft',count:1},{q:'Creative Cloud',count:1}]);
});
