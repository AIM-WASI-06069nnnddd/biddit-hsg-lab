import { solvePlan, firstClash } from './engine.mjs';
import { makeCatalogue, shortTitle } from './catalog.mjs';
import { analyzeDebrief } from './debrief.mjs';
import { defaultPlan, loadWorkspace, resolveCourse, storageKey } from './state.mjs';
import { editBudget, editCatalogueCourse, editCustom, openDialog, closeDialog } from './editor.mjs';
import { button, categoryText, courseType, dateText, element as el, groupText, number, poolText, setLanguage, slotText, t, termText, weekday } from './ui.mjs';
import { readFriendPlan, makeFriendView } from './friends.mjs';

const $ = id => document.getElementById(id);
let catalogue, state, storage, result;
let saved = true;
let readied = false;
let page = 'plan';
let friends;

function persist() {
  try {
    if (!storage) throw new Error();
    storage.setItem(storageKey,JSON.stringify(state));
    saved=true;
  } catch { saved=false; }
  $('save-state').textContent = saved ? t('Auf diesem Gerät gespeichert','Saved on this device') : t('Nur in dieser Sitzung','This session only');
}
function plan() { return state.plans[state.term]; }
function courses() { return plan().entries.map(entry=>resolveCourse(entry,catalogue)); }
function settings() { return {budgets:plan().budgets, margin:plan().margin}; }
function announce(message) { $('announcement').textContent=message; }
function currentListings() { return catalogue.terms[state.term==='old'?'FS27':state.term]; }

function showPage(which, focus=false) {
  page=which;
  $('plan-screen').hidden=page!=='plan';
  $('catalog-screen').hidden=page!=='catalog';
  $('friends-screen').hidden=page!=='friends';
  for(const target of ['plan','catalog','friends']) {
    const link=$('nav-'+target);
    if(target===page)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  if(page==='catalog')renderCatalogue();
  if(page==='friends')friends.render();
  if(focus)(page==='catalog'?$('search'):$('nav-'+page)).focus({preventScroll:true});
}
function navigate(which) {
  history.replaceState(null,'','#'+which);
  showPage(which,true);
}
function openHash() {
  const hash=location.hash;
  if(hash.startsWith('#friends=')) {
    const friend=readFriendPlan(location.href,catalogue);
    if(friend) {
      friends.set(friend);
      if(state.term!==friend.term)changeTerm(friend.term);
    }
    showPage('friends');
  } else {
    showPage(hash==='#catalog'?'catalog':hash==='#friends'?'friends':'plan');
  }
}
function writeEntry(entry, priority, replacedId) {
  const p=plan();
  const remaining=p.entries.filter(e=>e.id!==replacedId && e.id!==entry.id);
  remaining.splice(Math.min(remaining.length,Math.max(0,priority-1)),0,entry);
  p.entries=remaining;
  changed(t('Kurs im Plan gespeichert.','Course saved to your plan.'));
}
function changed(message) {
  plan().example=false;
  persist(); render(); announce(message);
}
function deleteEntry(id) {
  plan().entries=plan().entries.filter(e=>e.id!==id);
  changed(t('Kurs aus dem Plan entfernt.','Course removed.'));
}
function openCustom(entry=null) {
  editCustom({entry,entries:plan().entries,legacy:state.term==='old',save:(next,rank)=>writeEntry(next,rank,entry?.id),remove:()=>deleteEntry(entry.id)});
}
function openCourse(listing, current=null, initialId=null) {
  editCatalogueCourse({listing,initialId:initialId || current?.id,current,entries:plan().entries,
    save:(next,rank)=>writeEntry(next,rank,current?.id),remove:()=>deleteEntry(current.id)});
}
function openRow(course) {
  const entry=plan().entries.find(e=>e.id===course.id);
  if(entry.custom) {openCustom(entry);return;}
  openCourse(currentListings().find(group=>group.family===course.family),entry);
}
function fitReplacement(course) {
  const listing=currentListings().find(group=>group.family===course.family);
  if (!listing || listing.sections.length<2) return null;
  const used=new Set(plan().entries.map(e=>e.id));
  const currentCourses=courses();
  const selectedIds=result.selected.map(c=>c.id);
  for (const other of listing.sections) {
    if(used.has(other.id))continue;
    const proposed=currentCourses.map(c=>c.id===course.id?{...other,estimate:course.estimate}:c);
    const accepted=new Set(solvePlan(proposed,settings()).selected.map(c=>c.id));
    if(accepted.has(other.id)&&selectedIds.every(id=>accepted.has(id)))return other;
  }
  return null;
}
function changeGroup(course, other) {
  const rank=plan().entries.findIndex(entry=>entry.id===course.id)+1;
  writeEntry({id:other.id,estimate:course.estimate},rank,course.id);
  announce(shortTitle(other)+' · '+groupText(other)+' · '+t('passt in den Plan.','fits your plan.'));
}
function renderList() {
  const entries=courses();
  const outcomes=new Map([...result.selected,...result.skipped].map(c=>[c.id,c]));
  if (!entries.length) {
    $('course-list').replaceChildren(el('p','empty',t('Dein Plan ist leer. Wähle im Kursverzeichnis deine erste Gruppe.','Your plan is empty. Choose your first group from the catalogue.')));
    return;
  }
  const list=entries.map((c,i)=>{
    const outcome=outcomes.get(c.id);
    const row=el('article','course-row'+(outcome.reason?' needs-attention':''));
    const edit=button('','row-button',()=>openRow(c));
    edit.id='edit-'+c.id;
    const details=el('span','row-title');
    details.append(el('strong','',shortTitle(c)));
    const meta=[courseType(c)];
    if(c.group)meta.push(groupText(c));
    meta.push(slotText(c.meetings));
    details.append(el('span','meta',meta.join(' · ')));
    const right=el('span','bid');
    right.append(el('strong','',number(outcome.bid)),el('small','',t('Punkte','points')));
    edit.append(el('span','rank',String(i+1).padStart(2,'0')),details,right);
    edit.setAttribute('aria-label',t('Kurs bearbeiten: ','Edit course: ')+c.title);
    row.append(edit);
    if(outcome.reason) {
      const no=el('div','issue');
      const message=el('span');
      if(outcome.reason==='conflict') {
        const clashing=outcomes.get(outcome.conflictIds[0]);
        const meet=firstClash(c,clashing);
        const when=meet ? ((meet.date ? dateText(meet.date) : weekday(meet.day)) + ', ' + meet.start) : '';
        message.textContent=t('Zeitgleich mit ','Overlaps with ')+shortTitle(clashing)+(when?' · '+when:'');
      } else if(outcome.reason==='alternative') {
        const other=outcomes.get(outcome.alternativeId);
        message.textContent=t('Andere Gruppe hat Vorrang: ','Higher-priority group: ')+groupText(other)+'.';
      } else { message.textContent=t('Dir fehlen ','You need ')+number(outcome.shortfall)+t(' Punkte für diesen Kurs.',' more points for this course.'); }
      no.append(message);
      if(outcome.reason==='conflict') {
        const other=fitReplacement(c);
        if(other)no.append(button(t('Zu Gruppe '+other.group+' wechseln','Switch to group '+other.group),'inline-action',()=>changeGroup(c,other)));
      }
      row.append(no);
    }
    return row;
  });
  $('course-list').replaceChildren(...list);
}

function renderWallets() {
  let pools=[...new Set(courses().map(c=>c.pool || 'core'))];
  if(!pools.length)pools=[state.term==='old'?'shared':'core'];
  $('wallets').replaceChildren(...pools.map(pool=>{
    const block=el('div','wallet');
    const budget=plan().budgets[pool];
    const free=result.remainingByPool[pool];
    const head=el('div','wallet-head');
    const edit=button(t('Ändern','Edit'),'inline-action',()=>editBudget(pool,budget,v=>{
      plan().budgets[pool]=v;changed(t('Budget gespeichert.','Budget saved.'));
    }));
    edit.id='budget-'+pool;edit.setAttribute('aria-label',t('Budget ändern: ','Change budget: ')+poolText(pool));
    head.append(el('strong','',poolText(pool)),edit);
    const bar=el('div','balance-bar'),used=el('i');
    used.style.width=(budget?100*(budget-free)/budget:0)+'%';bar.append(used);
    block.append(head,el('p','balance',number(budget-free)+' / '+number(budget)+t(' Punkte verplant',' points planned')),bar,
      el('p','small-muted',number(free)+t(' Punkte übrig',' points left')));
    return block;
  }));
}
function renderResult() {
  $('fit').textContent=result.selected.length+' / '+plan().entries.length;
  $('fit-label').textContent=t('Kursgruppen passen','course groups fit');
  const ects=number(result.ects);
  let note=t('Passt zeitlich und ins Budget.','Fits your budget and timetable.');
  if(!plan().entries.length)note=t('Dein Ergebnis erscheint, sobald du einen Kurs hinzufügst.','Add a course to see your result.');
  else if(result.skipped.length)note=t('Die Gründe stehen direkt bei den betroffenen Kursen.','See the affected courses for the reasons.');
  $('outcome').textContent=plan().entries.length?t(ects+' ECTS im Plan. ',ects+' planned ECTS. ')+note:note;
  renderWallets();
  $('margin').value=plan().margin;
  $('margin-value').value='+'+plan().margin+' %';
  $('margin').style.setProperty('--fill',(plan().margin/60*100)+'%');
  if($('what-if').open)renderScenarios();
}
function renderScenarios() {
  const area=$('stress-test');
  if (!plan().entries.length) {area.replaceChildren();return;}
  const analysis=analyzeDebrief(courses(),settings());
  const strip=el('div','comparisons');
  for(const {increase,result:scenario} of analysis.scenarios) {
    const cell=el('div');
    cell.append(el('span','',increase===0?t('Jetzt','Now'):'+'+(plan().margin+increase)+' %'),el('b','',scenario.selected.length+' / '+plan().entries.length));
    strip.append(cell);
  }
  const nodes=[strip];
  if(analysis.firstDrop) {
    const lost=analysis.firstDrop.lost.map(shortTitle).join(', ');
    nodes.push(el('p','explain',t('Ab +'+(analysis.firstDrop.increase+plan().margin)+' % fällt aus deinem aktuellen Plan: ','At +'+(analysis.firstDrop.increase+plan().margin)+'%, your current plan loses: ')+lost+'.'));
  }
  if(analysis.alternatives.length) {
    const alt=el('div','backup');
    const label=el('label','field'),select=el('select');
    select.id='backup-course';label.append(el('span','',t('Einen anderen Kurs vorziehen','Give another course first priority')),select);
    for(const {course} of analysis.alternatives)select.add(new Option(shortTitle(course)+(course.group?' · '+groupText(course):''),course.id));
    const preview=el('p','small-muted');
    const update=()=>{
      const option=analysis.alternatives[select.selectedIndex];
      preview.textContent=option.lost.length ? t('Dafür entfällt: ','Would replace: ')+option.lost.map(shortTitle).join(', ')+'.' : t('Alle bisher passenden Gruppen bleiben im Plan.','All previously possible groups still fit.');
    };
    select.onchange=update;update();
    alt.append(label,preview,button(t('An erste Stelle setzen','Make first priority'),'secondary',()=>{
      const entry=plan().entries.find(e=>e.id===select.value);
      if(entry)writeEntry(entry,1,entry.id);
    }));nodes.push(alt);
  }
  area.replaceChildren(...nodes);
}
function renderCatalogue() {
  const listings=currentListings();
  const term=state.term==='old'?'FS27':state.term;
  const needle=$('search').value.toLowerCase().trim();
  const category=$('category').value;
  const filtered=listings.filter(g=>(category==='all'||g.category===category) &&
    (!needle||[g.title,g.family,categoryText(g.category),...g.sections.flatMap(c=>[c.code,c.title])].some(s=>s.toLowerCase().includes(needle))));
  const sections=listings.reduce((n,g)=>n+g.sections.length,0);
  $('catalog-description').textContent=t(sections+' Lehrveranstaltungen inklusive Gruppen im '+termText(term)+'. Wähle einen Titel, um die Gruppen und Termine zu sehen.',sections+' class listings including groups in '+termText(term)+'. Choose a title to see the groups and dates.');
  $('found').textContent=filtered.length+' / '+listings.length+t(' Kurstitel',' course titles');
  $('catalog-list').replaceChildren(...filtered.map(g=>{
    const already=g.sections.filter(c=>plan().entries.some(e=>e.id===c.id));
    const allAdded=already.length===g.sections.length;
    const row=button('','catalog-row',()=>{
      if(state.term==='old'){changeTerm('FS27');}
      if(allAdded)openRow(already[0]); else openCourse(g);
    });
    row.id='catalog-'+g.family;
    const info=el('span','catalog-name');
    info.append(el('strong','',g.title),el('span','meta',categoryText(g.category)+' · '+g.family));
    const label=g.sections.length>1?number(g.sections.length)+t(' Gruppen',' groups'):t('Einzelveranstaltung','Single group');
    row.append(info,el('span','group-count',label),el('span','catalog-act',allAdded?t('Im Plan','In plan'):t('Auswählen','Choose')));
    return row;
  }));
  if(!filtered.length)$('catalog-list').append(el('p','empty',t('Kein Treffer. Suche nach einem anderen Titel oder einer Kursnummer.','No matches. Try a different title or course code.')));
}
function configureLanguage() {
  setLanguage(state.lang);
  document.documentElement.lang=state.lang;
  document.title='Biddit Pro × AI in Management | '+t('Assessment-Kursplan','Assessment course planner');
  document.querySelectorAll('[data-de][data-en]').forEach(node=>{node.textContent=node.dataset[state.lang];});
  for(const lang of ['de','en'])$(lang).setAttribute('aria-pressed',String(state.lang===lang));
  $('search').placeholder=t('Titel oder Kursnummer','Title or course number');
  const filter=$('category').value || 'all';
  $('category').replaceChildren(...['all','core','skills','seminar','language','accounting','computing'].map(key=>new Option(categoryText(key),key)));
  $('category').value=filter;
  $('term').replaceChildren(...Object.keys(state.plans).map(term=>new Option(termText(term),term)));
  $('term').value=state.term;
}
function render() {
  if(!readied)return;
  const p=plan();
  result=solvePlan(courses(),settings());
  $('plan-count').textContent=p.entries.length;
  $('catalog-count').textContent=currentListings().reduce((n,g)=>n+g.sections.length,0);
  $('plan-help').textContent=p.example
    ? t('Beispielplan mit echten HSG-Terminen und angenommenen Geboten. Klicke auf einen Kurs, um dein Gebot zu ändern.','Sample plan with real HSG dates and example bids. Select a course to change your bid.')
    : t('Die Reihenfolge zählt. Klicke auf eine Gruppe, um ihr Gebot oder ihre Priorität zu ändern.','Priority matters. Choose a group to change its bid or rank.');
  renderList();renderResult();showPage(page);
}
function changeTerm(term) {
  state.term=term;
  $('term').value=term;$('search').value='';$('category').value='all';
  $('what-if').open=plan().margin>0;
  persist();render();
}
function guide() {
  const list=el('ol','guide-steps');
  for(const [name,copy] of [
    [t('Kurse wählen','Choose courses'),t('Wähle ein Semester. Im Kursverzeichnis findest du die englischsprachigen Assessment-Kurse der HSG mit ihren Gruppen und Terminen.','Select a semester. The catalogue lists English-taught HSG Assessment courses with their groups and dates.')],
    [t('Punkte verteilen','Set your bids'),t('Trage für jede Gruppe ein, wie viele Punkte du setzen möchtest. Passe unter „Punktebudget“ deinen Stand aus Compass an.','Enter the points you want to bid on each group. Under Points budget, set the amount you have in Compass.')],
    [t('Plan prüfen','Check your plan'),t('Biddit Pro prüft die Kurse von oben nach unten. Bei einem Zeitkonflikt kannst du eine passende Parallelgruppe übernehmen. Deine echten Gebote gibst du in Compass ab.','Biddit Pro checks courses from top to bottom. If dates overlap, you can switch to a group that fits. Submit your actual bids in Compass.')],
  ]) {const li=el('li');li.append(el('strong','',name),el('p','',copy));list.append(li);}
  openDialog(t('So funktioniert Biddit Pro','How Biddit Pro works'),list);
}
function sources() {
  const list=el('ul','source-list');
  const refs=[
    [t('Offizielles HSG-Kursverzeichnis','Official HSG course catalogue'),'https://courses.unisg.ch/event/event-hierarchy'],
    [t('Assessment-Curriculum der HSG','HSG Assessment curriculum'),'https://www.unisg.ch/en/studying/programmes/bachelor/assessment-year-in-economics-law-and-international-affairs/curriculum/'],
    [t('Kurswahl und Prüfungen','Course choice and exams'),'https://www.unisg.ch/en/studying/studying-at-hsg/course-choice-and-exams/'],
    ['AI in Management Club','https://www.aim-club.ch/'],
  ];
  for(const [title,href] of refs){const li=el('li');const link=el('a','',title);link.href=href;link.target='_blank';link.rel='noopener';li.append(link);list.append(li);}
  openDialog(t('Daten & Berechnung','Data & calculations'),
    el('p','',t('Quelle ist der HSG-Katalog unter „Courses in English → Assessment“. Der Stand vom 8. Dezember 2026 enthält 175 Einträge im Herbst und 179 im Frühjahr. Die HSG kann Termine ändern.','The source is the HSG catalogue under Courses in English → Assessment. The 8 December 2026 snapshot includes 175 autumn and 179 spring listings. HSG may change dates.')),
    el('p','',t('Die Prüfung nutzt die einzelnen Veranstaltungstage. Von mehreren Gruppen derselben Veranstaltung passt höchstens eine in den Plan. ECTS desselben Moduls zählen einmal. Bei eigenen Terminen gelten die eingetragenen Zeiten wöchentlich.','Clashes are checked on actual class dates. Only one parallel group of each component can fit. Credits count once per module. Custom meeting times repeat weekly.')),
    el('p','',t('Das Beispielbudget und die Gebote sind frei gewählte Annahmen. Aufschläge werden pro Gebot auf ganze Punkte aufgerundet. Platzvergabe und Studienregeln richten sich nach Compass. Dein Entwurf bleibt in diesem Browser.','Budgets and bids in the sample are practice values. Each increased bid rounds up to a whole point. Compass handles seat allocation and programme rules. Your draft stays in this browser.')),
    list,el('p','small-muted',t('Unabhängiges Projekt der Hackathon-Nacht. Das offizielle Biddit der SHSG findest du über die HSG-Seite zur Kurswahl.','Independent hackathon project. HSG’s course-choice page links to the official SHSG Biddit service.')));
}
function reset() {
  const clear=()=>{plan().entries=[];plan().margin=0;changed(t('Plan geleert.','Plan cleared.'));closeDialog();};
  const actions=el('div','reset-actions');
  actions.append(button(t('Abbrechen','Cancel'),'secondary',closeDialog),button(t('Plan leeren','Clear plan'),'secondary',clear));
  if(state.term!=='old')actions.append(button(t('Beispiel laden','Load sample'),'primary',()=>{
    state.plans[state.term]=defaultPlan(state.term,catalogue);persist();render();closeDialog();
  }));
  openDialog(t('Plan zurücksetzen?','Reset this plan?'),el('p','',t('Nur die Auswahl für das angezeigte Semester wird ersetzt.','This replaces the selections for the semester shown.')),actions);
}
function attach() {
  $('nav-plan').onclick=e=>{e.preventDefault();navigate('plan');};
  $('nav-catalog').onclick=e=>{e.preventDefault();if(state.term==='old')changeTerm('FS27');navigate('catalog');};
  $('nav-friends').onclick=e=>{e.preventDefault();navigate('friends');};
  document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate('plan');};
  window.addEventListener('hashchange',openHash);
  $('term').onchange=e=>changeTerm(e.target.value);
  for(const lang of ['de','en'])$(lang).onclick=()=>{state.lang=lang;configureLanguage();persist();render();};
  $('add').onclick=()=>{if(state.term==='old')changeTerm('FS27');$('search').value='';$('category').value='all';navigate('catalog');};
  $('custom').onclick=()=>openCustom();
  $('search').oninput=renderCatalogue;$('category').onchange=renderCatalogue;
  $('guide').onclick=guide;$('sources').onclick=sources;$('reset').onclick=reset;
  $('margin').oninput=e=>{plan().margin=Number(e.target.value);persist();render();};
  $('what-if').addEventListener('toggle',()=>{if($('what-if').open)renderScenarios();});
}
async function start() {
  try {
    const response=await fetch('./assessment-data.json');
    if(!response.ok)throw Error('Catalogue unavailable');
    catalogue=makeCatalogue(await response.json());
    try {storage=window.localStorage;} catch {}
    state=loadWorkspace(catalogue,storage);
    friends=makeFriendView({catalogue,getTerm:()=>state.term,getCourses:courses,changeTerm});
    readied=true;configureLanguage();persist();attach();$('loading').hidden=true;
    $('what-if').open=plan().margin>0;
    openHash();render();
  } catch {
    $('loading').replaceChildren(el('p','',t('Der Kurskatalog konnte nicht geladen werden.','The catalogue could not be loaded.')),button(t('Erneut laden','Retry'),'secondary',()=>location.reload()));
  }
}
start();
