import test from 'node:test';
import assert from 'node:assert/strict';
import {names,months} from '../web/lobbying/model.mjs';
test('only full names and unique primary registry records match',()=>{
  const rows=names({' Bell Canada ': [[1]], 'BELL Canada.': [[2]], 'Bell Canada Inc.': [[3]], 'Énergie':[[4]], 'Other':[[5]]},
    [[1,'Bell Canada',10,['Other']],[2,'Energie',1],[3,'Other',1],[4,'Other',1]]);
  assert.deepEqual(rows.map(r=>[r.id,r.rows.length]),[[1,2]]);
});
test('calendar retains partial, empty and leap-year months without including dates outside overlap',()=>{
  const rows=months('2024-01-12','2024-03-06',[['2024-01-11'],['2024-01-12']],[['2024-03-06'],['2024-03-07']]);
  assert.deepEqual(rows.map(r=>[r.partial,r.awards.length,r.reports.length]),[[true,1,0],[false,0,0],[true,0,1]]);
});
