import { solvePlan } from './engine.mjs';

const format = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const n = value => format.format(value);
const names = courses => courses.map(course => course.title).join(', ');

function evaluateAt(courses, budget, margin, increase) {
  const adjusted = increase === 0 ? courses : courses.map(course =>
    course.margin == null ? course : { ...course, margin: course.margin + increase });
  return solvePlan(adjusted, { budget, margin: margin + increase });
}

function missingFrom(courses, other) {
  const ids = new Set(other.map(course => course.id));
  return courses.filter(course => !ids.has(course.id));
}

export function analyzeDebrief(courses, { budget, margin }) {
  const current = evaluateAt(courses, budget, margin, 0);
  const scenarios = [0, 15, 30].map(increase => {
    const result = increase === 0 ? current : evaluateAt(courses, budget, margin, increase);
    return { increase, result };
  });
  let firstDrop = null;
  for (let increase = 1; current.selected.length && increase <= 100; increase++) {
    const result = evaluateAt(courses, budget, margin, increase);
    const lost = missingFrom(current.selected, result.selected);
    if (lost.length) {
      firstDrop = { increase, lost };
      break;
    }
  }
  const alternatives = [];
  for (const item of current.skipped) {
    if (item.bid > budget) continue;
    const course = courses[item.rank - 1];
    const reordered = [course, ...courses.filter(other => other.id !== course.id)];
    const next = solvePlan(reordered, { budget, margin });
    alternatives.push({ course, next, lost: missingFrom(current.selected, next.selected),
      gained: missingFrom(next.selected, current.selected) });
  }
  return { current, scenarios, firstDrop, alternatives };
}

function el(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content != null) element.textContent = content;
  return element;
}

function scenarioCard({ increase, result }, courseCount) {
  const item = el('div', 'db-scenario' + (increase === 0 ? ' db-current' : ''));
  const heading = el('div', 'db-scenario-heading');
  heading.append(el('span', '', increase === 0 ? 'Current plan' : '+' + increase + ' pp'));
  const indicator = el('div', 'db-bar');
  indicator.setAttribute('aria-hidden', 'true');
  const fill = el('i');
  fill.style.width = (result.selected.length / courseCount * 100) + '%';
  indicator.append(fill);
  const count = el('div', 'db-scenario-count');
  count.append(el('strong', '', n(result.selected.length)), el('span', '', 'of ' + n(courseCount) + ' fit'));
  item.append(heading, count, indicator, el('div', 'db-scenario-meta',
    n(result.ects) + ' ECTS · ' + n(result.remaining) + ' pts left'));
  return item;
}

function alternativeSummary(alt, onPromote) {
  const preview = el('div', 'db-alternative');
  const change = (label, courses) => {
    const row = el('div', 'db-change');
    row.append(el('b', '', label), el('span', '', courses.length ? names(courses) : 'None'));
    return row;
  };
  preview.append(change('Enters', alt.gained), change('Leaves', alt.lost));
  const actions = el('div', 'db-plan-actions');
  const button = el('button', 'db-promote', 'Make top priority');
  button.type = 'button';
  button.setAttribute('aria-label', 'Make ' + alt.course.title + ' top priority');
  button.addEventListener('click', () => onPromote(alt.course.id));
  actions.append(el('span', 'db-plan-totals', n(alt.next.ects) + ' ECTS · ' + n(alt.next.remaining) + ' pts left'), button);
  preview.append(actions);
  return preview;
}

function addAlternatives(panel, analysis, onPromote) {
  const area = el('div', 'db-plan-b');
  const header = el('div', 'db-plan-header');
  header.append(el('h3', '', 'Plan B'));
  area.append(header);
  if (!analysis.alternatives.length) {
    area.append(el('p', 'db-note', analysis.current.skipped.length
      ? 'Every skipped course exceeds your full points budget. Try a lower estimate or a different budget.'
      : 'Every course fits your current plan. You can keep your priority order.'));
    panel.append(area);
    return;
  }
  const choice = el('label', 'db-choice');
  choice.append(el('span', '', 'Try prioritizing'));
  const select = el('select');
  for (const { course } of analysis.alternatives) {
    const option = el('option', '', course.title);
    option.value = course.id;
    select.append(option);
  }
  choice.append(select);
  area.append(choice);
  const preview = el('div');
  preview.setAttribute('aria-live', 'polite');
  const renderAlternative = () => {
    const option = analysis.alternatives[select.selectedIndex];
    preview.replaceChildren(alternativeSummary(option, onPromote));
  };
  select.addEventListener('change', renderAlternative);
  renderAlternative();
  area.append(preview);
  panel.append(area);
}

export function renderDebrief(container, courses, { budget, margin }, onPromote) {
  const panel = el('section', 'db-panel');
  const heading = el('div', 'db-heading');
  const icon = el('div', 'db-icon');
  icon.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) icon.append(el('i'));
  heading.append(icon, el('h2', '', 'Stress test'));
  panel.append(heading);
  if (courses.length === 0) {
    panel.append(el('p', 'db-note', 'Add a course to see how much extra bidding pressure your shortlist can absorb.'));
    container.replaceChildren(panel);
    return;
  }
  panel.append(el('p', 'db-intro', 'See what still fits if every bid buffer rises by 15 or 30 percentage points.'));
  const analysis = analyzeDebrief(courses, { budget, margin });
  const scenarios = el('div', 'db-scenarios');
  for (const scenario of analysis.scenarios) scenarios.append(scenarioCard(scenario, courses.length));
  panel.append(scenarios);
  const tipping = el('div', 'db-tipping');
  if (analysis.firstDrop) {
    const { increase, lost } = analysis.firstDrop;
    tipping.append(el('strong', '', 'First drop at +' + increase + ' pp'), el('span', '',
      names(lost) + (lost.length === 1 ? ' leaves' : ' leave') + ' the plan at this buffer increase.'));
  } else if (analysis.current.selected.length) {
    tipping.append(el('strong', '', 'Holds through +100 pp'), el('span', '',
      'Every course in the current plan still fits at each increase tested.'));
  } else {
    tipping.append(el('strong', '', 'No course fits yet'), el('span', '',
      'The current estimates already exceed the available budget.'));
  }
  panel.append(tipping);
  addAlternatives(panel, analysis, onPromote);
  container.replaceChildren(panel);
}
