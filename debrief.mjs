import { solvePlan } from './engine.mjs';

function evaluateAt(courses, budget, margin, increase, budgets) {
  const adjusted = increase === 0 ? courses : courses.map(course =>
    course.margin == null ? course : { ...course, margin: course.margin + increase });
  return solvePlan(adjusted, { budget, budgets, margin: margin + increase });
}

function missingFrom(courses, other) {
  const ids = new Set(other.map(course => course.id));
  return courses.filter(course => !ids.has(course.id));
}

export function analyzeDebrief(courses, { budget, margin, budgets = null }) {
  const current = evaluateAt(courses, budget, margin, 0, budgets);
  const scenarios = [0, 15, 30].map(increase => {
    const result = increase === 0 ? current : evaluateAt(courses, budget, margin, increase, budgets);
    return { increase, result };
  });
  let firstDrop = null;
  for (let increase = 1; current.selected.length && increase <= 100; increase++) {
    const result = evaluateAt(courses, budget, margin, increase, budgets);
    const lost = missingFrom(current.selected, result.selected);
    if (lost.length) {
      firstDrop = { increase, lost };
      break;
    }
  }
  const alternatives = [];
  for (const item of current.skipped) {
    if (item.bid > (budgets ? budgets[item.pool || 'core'] : budget)) continue;
    const course = courses[item.rank - 1];
    const reordered = [course, ...courses.filter(other => other.id !== course.id)];
    const next = solvePlan(reordered, { budget, budgets, margin });
    alternatives.push({ course, next, lost: missingFrom(current.selected, next.selected),
      gained: missingFrom(next.selected, current.selected) });
  }
  return { current, scenarios, firstDrop, alternatives };
}

