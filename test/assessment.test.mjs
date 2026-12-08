import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCatalogue, sampleEntries } from '../catalog.mjs';
import { solvePlan, conflicts, firstClash, demoCourses } from '../engine.mjs';
import { loadWorkspace, resolveCourse, storageKey } from '../state.mjs';

const snapshot=JSON.parse(readFileSync(new URL('../assessment-data.json',import.meta.url)));
const catalogue=makeCatalogue(snapshot);
const find=code=>[...catalogue.events.values()].find(c=>c.code===code);

test('catalogue snapshot contains both complete terms with their original dates and links',()=>{
  assert.equal(catalogue.events.size,354);
  assert.equal(catalogue.terms.HS26.length,50);
  assert.equal(catalogue.terms.FS27.length,49);
  assert.equal(catalogue.terms.HS26.flatMap(g=>g.sections).length,175);
  assert.equal(catalogue.terms.FS27.flatMap(g=>g.sections).length,179);
  assert.equal([...catalogue.events.values()].flatMap(c=>c.meetings).length,3262);
  for(const c of catalogue.events.values()) {
    assert.ok(c.source.endsWith('/'+c.id));
    assert.ok(c.meetings.length>0);
    assert.ok(c.meetings.every(m=>m.start<m.end && m.date.match(/^202[67]-/)));
  }
});

test('published dates distinguish different teaching weeks and custom meetings recur weekly',()=>{
  const first={meetings:[{day:'Fri',date:'2027-02-26',start:'08:15',end:'10:00'}]};
  const nextWeek={meetings:[{day:'Fri',date:'2027-03-05',start:'08:15',end:'10:00'}]};
  assert.equal(conflicts(first,nextWeek),false);
  assert.equal(conflicts(first,{meetings:[{day:'Fri',start:'09:00',end:'10:15'}]}),true);
  assert.equal(firstClash(first,nextWeek),null);
});

test('sample clashes can be fixed with the corresponding parallel law exercise',()=>{
  for(const term of ['HS26','FS27']) {
    const courses=sampleEntries(term,catalogue).map(e=>resolveCourse(e,catalogue));
    const options={budgets:{core:1000,context:1000},margin:0};
    const plan=solvePlan(courses,options);
    assert.equal(plan.selected.length,3);
    assert.equal(plan.skipped[0].reason,'conflict');
    const law=courses[2];
    const replacement={...find(law.code.replace(/02$/,'01')),estimate:law.estimate};
    courses[2]=replacement;
    const fixed=solvePlan(courses,options);
    assert.equal(fixed.selected.length,4);
    assert.equal(fixed.spent,935);
    assert.equal(solvePlan(courses,{...options,margin:7}).selected.length,3);
  }
});

test('separate point accounts, parallel groups and shared module credits are handled independently',()=>{
  const rows=['2,102,2.01','2,102,2.02','2,102,1.01','2,752,1.00'].map((code,i)=>({...find(code),meetings:[],estimate:[40,50,50,35][i]}));
  const plan=solvePlan(rows,{budgets:{core:80,context:40}});
  assert.deepEqual(plan.skipped.map(c=>c.reason),['alternative','budget']);
  assert.equal(plan.remainingByPool.context,5);
  assert.equal(plan.skipped[1].shortfall,10);
  assert.equal(solvePlan(rows.slice(0,3),{budget:1000}).ects,5.5);
});

test('old personal drafts survive a new session, untouched demo drafts do not displace the current year',()=>{
  const values=new Map();
  const storage={getItem:key=>values.get(key)||null};
  values.set('biddit.hsg.rehearsal.v1',JSON.stringify({budget:1000,margin:0,courses:demoCourses.slice(0,7)}));
  assert.equal(loadWorkspace(catalogue,storage).plans.old,undefined);
  values.set('biddit.hsg.rehearsal.v1',JSON.stringify({budget:777,margin:5,courses:demoCourses.slice(0,1)}));
  const loaded=loadWorkspace(catalogue,storage);
  assert.equal(loaded.plans.old.budgets.shared,777);
  assert.equal(loaded.term,'FS27');
  loaded.lang='en';loaded.term='old';values.set(storageKey,JSON.stringify(loaded));
  assert.equal(loadWorkspace(catalogue,storage).plans.old.entries[0].custom.title,'Venture Building');
});
