const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const languageTitle = title => title.replace(/^Englisch C1/, 'English C1').replace(/, Gruppe (\d+)$/, ', Group $1');

function subject(code) {
  const number = Number(code.split(',')[1]);
  if (number >= 900) return 'computing';
  if (number >= 800) return 'language';
  if (number >= 700) return 'seminar';
  if (number === 224) return 'skills';
  if (number === 282) return 'accounting';
  return 'core';
}

export function makeCatalogue(snapshot) {
  const events = new Map();
  const terms = {};
  for (const [term, source] of Object.entries(snapshot.terms)) {
    const listings = new Map();
    for (const row of source.sections) {
      const family = row.code.split('.')[0];
      const title = languageTitle(row.title);
      const category = subject(row.code);
      const baseTitle = title.replace(/, Group \d+$/, '');
      const module = row.code.split(',').slice(0, 2).join(',');
      const schoolSubject = module.endsWith(',203') ? module.replace(/203$/, '202') : module;
      const group = Number(row.code.split('.')[1]);
      const id = String(row.event);
      const course = {
        id, term, title, baseTitle, code: row.code, family, group, category,
        // Parallel groups of a component are alternatives. Both maths exercise speeds lead to the same module.
        choiceKey: module.endsWith(',203') ? family.replace(',203,', ',202,') : family,
        creditKey: schoolSubject,
        pool: ['language','seminar','skills'].includes(category) ? 'context' : 'core',
        ects: row.ects, estimate: 0,
        source: 'https://courses.unisg.ch/event/events/by-term/' + source.id + '/' + id,
        meetings: row.dates.map(([date, start, end]) => ({
          date, start, end,
          day: weekdays[new Date(date + 'T12:00:00Z').getUTCDay()],
        })),
      };
      events.set(id, course);
      if (!listings.has(family)) listings.set(family, { family, title: baseTitle, category, sections: [] });
      listings.get(family).sections.push(course);
    }
    terms[term] = [...listings.values()];
  }
  return {events, terms};
}

export function shortTitle(course) {
  if (!course.code) return course.title;
  const code = course.code.split(',')[1];
  const common = {102: 'Business Administration', 128: 'Microeconomics I', 150: 'Macroeconomics I', 172: course.term === 'HS26' ? 'Private Law' : 'Constitutional & International Law', 182: course.term === 'HS26' ? 'Political Science A' : 'Political Science B', 202: course.term === 'HS26' ? 'Mathematics with Statistics A' : 'Mathematics with Statistics B', 203: 'Mathematics with Statistics A', 224: course.term === 'HS26' ? 'Introduction to Academic Writing' : 'Integrative Project'};
  return common[code] || course.baseTitle;
}

export function sampleEntries(term, catalogue) {
  const codes = term === 'HS26'
    ? ['1,102,2.01', '1,128,2.01', '1,172,2.02', '1,203,2.01']
    : ['2,102,2.01', '2,150,2.01', '2,172,2.02', '2,202,2.01'];
  const bids = [300, 260, 185, 190];
  const courseIds = new Map([...catalogue.events.values()].map(course => [course.code, course.id]));
  return codes.map((code, i) => ({ id: courseIds.get(code), estimate: bids[i] }));
}
