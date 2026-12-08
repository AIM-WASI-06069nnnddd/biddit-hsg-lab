import { sampleEntries, shortTitle } from './catalog.mjs';
import { button, courseType, element as el, groupText, t, termText } from './ui.mjs';

export function readFriendPlan(link, catalogue) {
  const value = link.trim();
  if (value.length > 3000) return null;
  let hash;
  try { hash = new URL(value, 'https://biddit-hsg-lab.vercel.app/').hash; }
  catch { return null; }
  if (!hash.startsWith('#friends=')) return null;
  const [term, ...ids] = hash.slice('#friends='.length).split('.');
  if (!Object.hasOwn(catalogue.terms, term) || !ids.length) return null;
  const courses = [...new Set(ids)].map(id => catalogue.events.get(id));
  return courses.every(course => course?.term === term) ? { term, courses } : null;
}

export function comparePlans(own, friend) {
  const modules = new Map();
  for (const [side, courses] of [['own', own], ['friend', friend]]) {
    for (const course of courses) {
      if (!modules.has(course.creditKey)) modules.set(course.creditKey, { title: shortTitle(course), own: [], friend: [] });
      modules.get(course.creditKey)[side].push(course);
    }
  }
  const shared = [], different = [];
  for (const row of modules.values()) {
    if (!row.own.length || !row.friend.length) { different.push(row); continue; }
    const ownIds = new Set(row.own.map(c => c.id));
    const friendIds = new Set(row.friend.map(c => c.id));
    shared.push({ ...row, same: row.own.filter(c => friendIds.has(c.id)),
      own: row.own.filter(c => !friendIds.has(c.id)), friend: row.friend.filter(c => !ownIds.has(c.id)) });
  }
  return { shared, different };
}

export function makeFriendView({ catalogue, getTerm, getCourses, changeTerm }) {
  const tools = document.getElementById('friend-tools');
  const result = document.getElementById('friend-result');
  const plans = new Map();
  const set = plan => plans.set(plan.term, plan);
  const label = c => [courseType(c), groupText(c)].filter(Boolean).join(' · ');

  function renderResult() {
    const term = getTerm();
    const friend = plans.get(term);
    if (!friend) { result.replaceChildren(); return; }
    const own = getCourses().filter(c => c.term === term);
    const { shared, different } = comparePlans(own, friend.courses);
    const total = shared.reduce((count, row) => count + row.same.length, 0);
    function rowView(row) {
      const item = el('li', 'friend-course');
      item.append(el('strong', '', row.title));
      const sections = el('div', 'friend-sections');
      for (const [heading, courses, kind] of [
        [t('Zusammen', 'Together'), row.same, 'together'],
        [t('Nur du', 'Only you'), row.own, ''],
        [t('Nur im Freundesplan', 'Only in friend’s plan'), row.friend, ''],
      ]) {
        for (const course of courses ?? []) sections.append(el('span', kind, `${heading} · ${label(course)}`));
      }
      item.append(sections);
      return item;
    }
    const common = el('ul', 'friend-list');
    common.append(...shared.map(rowView));
    const separate = el('details', 'friend-other');
    separate.append(el('summary', '', t('Kurse in nur einem Plan', 'Courses in just one plan')+` (${different.length})`));
    const other = el('ul', 'friend-list');
    other.append(...different.map(rowView));
    separate.append(other);
    const clear = button(t('Vergleich entfernen', 'Remove comparison'), 'text-button', () => {
      plans.delete(term);
      if (location.hash.startsWith('#friends=')) history.replaceState(null, '', '#friends');
      renderResult();
    });
    const title = el('div', 'friend-result-head');
    title.append(el('h3', '', friend.example ? t('Vergleich mit Beispielplan', 'Sample comparison') : t('Vergleich mit Freundesplan', 'Comparison with friend’s plan')), clear);
    const counts = el('p', 'friend-totals', t(`${shared.length} gemeinsame Kurse · ${total} identische Gruppen`, `${shared.length} shared courses · ${total} identical groups`));
    counts.setAttribute('role', 'status');
    result.replaceChildren(title, counts);
    if (shared.length) result.append(common);
    if (different.length) result.append(separate);
  }

  function render() {
    const term = getTerm();
    result.replaceChildren();
    if (!Object.hasOwn(catalogue.terms, term)) {
      tools.replaceChildren(el('p', '', t('Wähle ein Assessment-Semester, um Kursgruppen zu vergleichen.', 'Select an Assessment semester to compare course groups.')));
      return;
    }
    const own = getCourses().filter(course => course.term === term);
    const share = el('div', 'friend-form');
    const yourLink = el('input', '');
    yourLink.readOnly = true;
    yourLink.setAttribute('aria-label', t('Dein Planlink', 'Your plan link'));
    const link = new URL(location.href);
    link.hash = `friends=${term}.${own.map(c => c.id).join('.')}`;
    yourLink.value = own.length ? link.href : '';
    yourLink.disabled = !own.length;
    const copyStatus = el('p', 'friend-note');
    copyStatus.setAttribute('role', 'status');
    const copy = button(t('Link kopieren', 'Copy link'), 'primary', async () => {
      try {
        await navigator.clipboard.writeText(yourLink.value);
        copyStatus.textContent = t('Link kopiert.', 'Link copied.');
      } catch {
        yourLink.focus(); yourLink.select();
        copyStatus.textContent = t('Der Link ist markiert. Kopiere ihn jetzt.', 'The link is selected. Copy it now.');
      }
    });
    copy.disabled = !own.length;
    const shareFields = el('div', 'friend-fields');
    shareFields.append(yourLink, copy);
    share.append(el('h3', '', t('Deinen Plan teilen', 'Share your plan')), shareFields,
      el('p', 'friend-note', own.length ? t('Im Link stehen nur das Semester und deine ausgewählten HSG-Gruppen.', 'The link contains only your term and selected HSG groups.') : t('Füge deinem Plan zuerst einen HSG-Kurs hinzu.', 'Add an HSG course to your plan first.')), copyStatus);

    const compare = el('form', 'friend-form');
    const input = el('input', '');
    input.type = 'url';
    input.required = true;
    input.placeholder = t('Planlink einfügen', 'Paste a plan link');
    input.setAttribute('aria-label', t('Planlink von Freunden', 'Friend’s plan link'));
    const compareButton = el('button', 'secondary', t('Vergleichen', 'Compare'));
    compareButton.type = 'submit';
    const feedback = el('p', 'friend-note');
    feedback.setAttribute('role', 'status');
    if (location.hash.startsWith('#friends=') && !readFriendPlan(location.href, catalogue)) {
      feedback.textContent = t('Dieser Planlink ist ungültig.', 'This plan link is invalid.');
    }
    compare.onsubmit = event => {
      event.preventDefault();
      const plan = readFriendPlan(input.value, catalogue);
      if (!plan) { feedback.textContent = t('Bitte füge einen gültigen Biddit Pro-Planlink ein.', 'Paste a valid Biddit Pro plan link.'); return; }
      input.value = '';
      feedback.textContent = '';
      if (location.hash.startsWith('#friends=')) history.replaceState(null, '', '#friends');
      set(plan);
      if (plan.term === term) renderResult();
      else changeTerm(plan.term);
    };
    const demo = button(t('Mit Beispiel vergleichen', 'Try a sample comparison'), 'text-button', () => {
      const [business, economics, law] = sampleEntries(term, catalogue).map(entry => catalogue.events.get(entry.id));
      const sections = catalogue.terms[term].flatMap(listing => listing.sections);
      const otherLaw = sections.find(c => c.family === law.family && c.id !== law.id);
      const lecture = sections.find(c => c.creditKey === business.creditKey && c.family.endsWith(',1'));
      if (location.hash.startsWith('#friends=')) history.replaceState(null, '', '#friends');
      set({term, courses: [business, economics, otherLaw, lecture].filter(Boolean), example: true});
      feedback.textContent = '';
      renderResult();
    });
    const compareFields = el('div', 'friend-fields');
    compareFields.append(input, compareButton);
    compare.append(el('h3', '', t('Plan von Freunden öffnen', 'Open a friend’s plan')), compareFields, demo, feedback);
    tools.replaceChildren(share, compare);
  }

  return { set, render() { render(); renderResult(); } };
}
