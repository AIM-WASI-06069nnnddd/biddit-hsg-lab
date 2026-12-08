export let language = 'de';
export const setLanguage = value => { language = value === 'en' ? 'en' : 'de'; };
export const t = (de, en) => language === 'de' ? de : en;
export const number = value => new Intl.NumberFormat(t('de-CH','en-GB'), { maximumFractionDigits: 2 }).format(value);
const germanDays = {Mon:'Mo', Tue:'Di', Wed:'Mi', Thu:'Do', Fri:'Fr', Sat:'Sa', Sun:'So'};
export const weekday = day => language === 'de' ? (germanDays[day] || day) : day;
export const dateText = date => new Intl.DateTimeFormat(t('de-CH','en-GB'), {day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
export const termText = term => ({HS26:t('Herbst 2026','Autumn 2026'), FS27:t('Frühjahr 2027','Spring 2027'), old:t('Früherer Entwurf','Previous draft')})[term];
export const categoryText = category => ({
  all:t('Alle Bereiche','All subjects'),core:t('Fachstudium','Core studies'),skills:t('Methoden & Projekte','Skills & projects'),
  seminar:t('Kultur- & Sozialwissenschaften','Cultural & social sciences'),language:t('Sprachen','Languages'),
  computing:t('Informatik','Computer science'),accounting:t('Buchhaltung','Accounting'),
})[category] || category;
export const poolText = pool => pool==='context' ? t('Kontextstudium','Contextual studies') : pool==='shared' ? t('Gemeinsames Budget','Shared budget') : t('Fachstudium','Core studies');

export function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content != null) node.textContent = content;
  return node;
}

export function button(label, className, action) {
  const control = element('button', className, label);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

export function courseType(course) {
  if (!course.code) return t('Eigener Termin','Custom course');
  if (course.category === 'seminar') return t('Seminar','Seminar');
  if (course.category === 'language') return t('Sprachkurs','Language class');
  return {'1':t('Lehrveranstaltung','Class'),'2':t('Übung','Exercise'),'3':t('Selbststudium','Independent study')}[course.family.split(',')[2]];
}

export function groupText(course) {
  return course.group ? t('Gruppe ','Group ') + course.group : t('Einzelveranstaltung','Single group');
}

export function slotText(meetings) {
  if (!meetings.length) return t('Keine Zeiten eingetragen','No times entered');
  const patterns = [...new Set(meetings.map(m => weekday(m.day) + ' ' + m.start + '–' + m.end))];
  if (patterns.length === 1) return patterns[0];
  return patterns[0] + t(' und weitere Zeiten',' and other times');
}

export function sourceLink(course) {
  const link = element('a', 'source-link', t('Im HSG-Verzeichnis öffnen','Open official HSG listing'));
  link.href = course.source;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}
