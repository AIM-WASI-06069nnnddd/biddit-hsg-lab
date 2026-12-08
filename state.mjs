import { demoCourses, solvePlan } from './engine.mjs';
import { sampleEntries } from './catalog.mjs';

export const storageKey = 'biddit.pro.assessment.v1';
const oldKey = 'biddit.hsg.rehearsal.v1';
const validTerm = term => term === 'HS26' || term === 'FS27';
const points = n => Number.isInteger(n) && n >= 0 && n <= 1000000;

export function defaultPlan(term, catalogue) {
  return { entries:sampleEntries(term,catalogue), budgets:{core:1000, context:1000}, margin:0, example:true };
}

export function resolveCourse(entry, catalogue) {
  const course = entry.custom || catalogue.events.get(entry.id);
  return {...course,estimate:entry.estimate};
}

function validPlan(plan, term, catalogue) {
  if (!plan || !Array.isArray(plan.entries) || plan.entries.length>500 || !points(plan.margin) || plan.margin>60) return false;
  const pools=term==='old'?['shared']:['core','context'];
  if (!pools.every(pool=>points(plan.budgets?.[pool]))) return false;
  for (const entry of plan.entries) {
    if (!entry || !points(entry.estimate)) return false;
    if (entry.custom) {
      const course=entry.custom;
      if (course.id!==entry.id || typeof course.title!=='string' || !course.title.trim() || !pools.includes(course.pool) || !Array.isArray(course.meetings)) return false;
    } else if (catalogue.events.get(entry.id)?.term!==term) return false;
  }
  try {
    solvePlan(plan.entries.map(entry=>resolveCourse(entry,catalogue)),{budgets:plan.budgets,margin:plan.margin});
    return true;
  } catch { return false; }
}

function oldDraft(storage,catalogue) {
  try {
    const old=JSON.parse(storage.getItem(oldKey));
    if (!Array.isArray(old?.courses) || !points(old.budget) || !points(old.margin) || old.margin>60) return null;
    const original=demoCourses.slice(0,7);
    if (old.budget===1000 && old.margin===0 && JSON.stringify(old.courses)===JSON.stringify(original)) return null;
    const plan={entries:old.courses.map(c=>({id:c.id,estimate:c.estimate,custom:{...c,pool:'shared'}})),budgets:{shared:old.budget},margin:old.margin,example:false};
    return validPlan(plan,'old',catalogue)?plan:null;
  } catch { return null; }
}

export function loadWorkspace(catalogue, storage) {
  const state = { term:'FS27', lang:'de', plans:{HS26:defaultPlan('HS26',catalogue),FS27:defaultPlan('FS27',catalogue)} };
  if (!storage) return state;
  try {
    const saved=JSON.parse(storage.getItem(storageKey));
    if (saved?.plans && typeof saved.plans==='object') {
      for (const term of ['HS26','FS27','old']) {
        if (validPlan(saved.plans[term],term,catalogue))state.plans[term]=saved.plans[term];
      }
      if (validTerm(saved.term) || (saved.term==='old' && state.plans.old))state.term=saved.term;
      state.lang=saved.lang==='en'?'en':'de';
    } else {
      const legacy=oldDraft(storage,catalogue);
      if (legacy) state.plans.old=legacy;
    }
  } catch { /* If browser storage is unreadable the catalogue still works. */ }
  return state;
}
