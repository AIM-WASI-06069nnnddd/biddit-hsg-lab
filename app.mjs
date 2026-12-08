import { demoCourses, solvePlan } from './engine.mjs';
import { renderDebrief } from './debrief.mjs';
import { openCourseEditor, openBudgetEditor } from './editor.mjs';
import { catalog, catalogById, priceCheck } from './catalog.mjs';
import { encodePlan, decodePlan, loadFriends, saveFriends, addFriend, friendsTaking } from './friends.mjs';

const $ = id => document.getElementById(id);
const storeKey = 'biddit.hsg.rehearsal.v1';
const num = new Intl.NumberFormat('en-US');
const baseColors = ['#00732c','#27944f','#007c32','#4aa76b','#168542','#63ad7d','#278e48','#478c60'];
const paths = {
  plus: 'M12 5v14M5 12h14', edit: 'm14 5 5 5M4 20l4.8-1 11-11a2 2 0 0 0-5-5l-11 11z',
  book: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zm9 1v14',
  device: 'M4 5h16v12H4zM2 20h20', info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-11v6m0-10v.1',
  sliders:'M3 6h6m5 0h7M3 12h11m5 0h2M3 18h3m5 0h10M9 4v4m5 2v4m-8 2v4',close:'m6 6 12 12M18 6 6 18',
  chev:'m9 5 7 7-7 7', venture:'M14 4q4-2 7-1 1 4-3 9l-5 5-6-6zm-5 6-5 1-2 4 6-1m7 1-1 6 4-2 1-5M6 17l-3 4m10-12a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  behavioral:'M3 19h18M5 16v-4m5 4v-7m5 7v-4m5 4V7M4 8l5-4 5 3 6-5',
  negotiation:'M3 4h13v9H9l-4 4v-4H3zM18 8h3v10h-3v3l-4-3h-4v-2',
  strategy:'M6 20h13l-1-4h-9zm3-4c2-2 4-4 4-7l-3 3-4-2 4-7 1 2 2-3c4 2 6 5 6 10l-1 4',
  analytics:'M3 20h18M5 17V9h3v8m3 0V4h3v13m3 0v-6h3v6',
  storytelling:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zm9 1v14',
  markets:'m2 8 10-5 10 5H2zm2 12h16M6 10v7m6-7v7m6-7v7',
  climate:'M5 19C1 9 9 4 21 3c0 12-5 18-14 15m-4 4L16 8', search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 3-4.3-4.3',
  link:'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', custom:'M4 5h16v15H4zm0 4h16m-11 3h6m-6 4h4'
};
function icon(key) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[key] || paths.custom)+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
function el(tag, cls, value) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(value!==undefined) node.textContent=value;
  return node;
}
const newState=()=>({budget:1000,margin:0,courses:structuredClone(demoCourses.slice(0,7))});
function load() {
  try {
    const stored=localStorage.getItem(storeKey); if(!stored) return newState();
    const value=JSON.parse(stored);
    if (!Number.isInteger(value.budget)||value.budget<0||value.budget>1000000||!Number.isInteger(value.margin)||value.margin<0||value.margin>60||!Array.isArray(value.courses)||value.courses.length>300) return newState();
    if(value.courses.some(c=>!c || typeof c.title!=='string' || !c.title.trim() || c.title.length>300||typeof c.category!=='string'||c.estimate>1000000||!Array.isArray(c.meetings)||c.meetings.length>100 || c.margin!=null)) return newState();
    solvePlan(value.courses,value);
    return value;
  } catch { return newState(); }
}
let state=load();
function save() {
  try { localStorage.setItem(storeKey,JSON.stringify(state)); }
  catch { $('save-state').lastElementChild.textContent='Session only'; }
}
function announce(message) { $('announcement').textContent=message; }
const courseTints={
  venture:['#dfefe4','#176539'],behavioral:['#eae5fa','#574191'],negotiation:['#efe6f7','#714888'],
  strategy:['#e2eee3','#386842'],analytics:['#e5e6f7','#514c89'],storytelling:['#f0e9fa','#6a5283'],markets:['#dceee3','#2c6543'],climate:['#e5ecd2','#586a31']
};
function promote(id, distance) {
  const from=state.courses.findIndex(c=>c.id===id); if(from<0)return;
  const to=Math.max(0,Math.min(state.courses.length-1,distance===undefined?0:from+distance));
  const [course]=state.courses.splice(from,1);state.courses.splice(to,0,course);
  render(true);announce(course.title+' is now priority '+(to+1)+'.');
  if(distance!==undefined) focusCourse(id);
}
function focusCourse(id) {
  const row=Array.from($('course-list').querySelectorAll('button')).find(b=>b.dataset.course===id);
  (row||$('add')).focus({preventScroll:true});
}
function editor(course=null) {
  openCourseEditor({course,courses:state.courses,onSave:newCourse=>{
    const index=state.courses.findIndex(c=>c.id===newCourse.id);
    if(index===-1)state.courses.push(newCourse);else state.courses[index]=newCourse;
    render(true);announce(newCourse.title+' saved.');focusCourse(newCourse.id);
  },onRemove:id=>{
    state.courses=state.courses.filter(c=>c.id!==id);render(true);announce('Course removed from your shortlist.');$('add').focus({preventScroll:true});
  },onMove:promote});
}
function renderList(result) {
  const list=$('course-list');
  const outcomes=new Map([...result.selected,...result.skipped].map(c=>[c.id,c]));
  if(!state.courses.length){list.replaceChildren(el('p','empty-list','Add your first course to build a bidding round.'));return;}
  list.replaceChildren(...state.courses.map((c,i)=>{
    const out=outcomes.get(c.id);const row=el('button','course-row');row.type='button';row.dataset.course=c.id;
    row.setAttribute('aria-label','Edit priority '+(i+1)+', '+c.title+', '+out.bid+' points, '+(out.reason==='conflict'?'time clash':out.reason==='budget'?'over budget':'in plan'));
    const badge=el('span','course-icon');const palette=Object.hasOwn(courseTints,c.id)?courseTints[c.id]:['#e3e9de','#4b684e'];
    badge.style.setProperty('--chip-bg',palette[0]);badge.style.setProperty('--chip-ink',palette[1]);badge.innerHTML=icon(Object.hasOwn(courseTints,c.id)?c.id:'custom');
    const details=el('span','course-detail');details.append(el('span','course-name',c.title));
    const first=c.meetings[0], when=first?first.day+' '+first.start+(c.meetings.length>1?' +'+(c.meetings.length-1):''):'Time to be confirmed';
    const meta=el('span','course-meta');meta.append(el('span','',when),el('span','dot','·'),el('span','',c.ects+' ECTS'));details.append(meta);
    const check=priceCheck(c,out.bid);if(check)details.append(el('span','price-tag '+check.level,check.text+' ('+check.low+'–'+check.high+')'));
    const bid=el('span','course-bid',num.format(out.bid)+' pts');bid.append(el('small',out.reason?'warn':'',out.reason==='conflict'?'Time clash':out.reason==='budget'?'Over budget':'In plan'));
    const chevron=el('span','chev');chevron.innerHTML=icon('chev');
    row.append(el('span','rank',String(i+1).padStart(2,'0')),badge,details,bid,chevron);row.addEventListener('click',()=>editor(c));return row;
  }));
}
function renderWallet(result) {
  $('spent').textContent=num.format(result.spent);$('budget').textContent=num.format(result.budget);
  $('reserve').textContent=num.format(result.remaining)+' pts free';$('in-plan').textContent=result.selected.length+' / '+state.courses.length;$('credits').textContent=num.format(result.ects);
  $('allocation-bar').replaceChildren(...result.selected.filter(c=>c.bid>0).map((c,i)=>{
    const n=el('i');n.style.width=(100*c.bid/result.budget)+'%';n.style.background=baseColors[i%baseColors.length];n.title=c.title+' · '+c.bid+' pts';return n;
  }));
}
function renderCurve() {
  const base=solvePlan(state.courses,{budget:state.budget,margin:0}).selected;
  const ids=new Set(base.map(c=>c.id));
  const counts=Array.from({length:61},(_,i)=>solvePlan(state.courses,{budget:state.budget,margin:i}).selected.filter(c=>ids.has(c.id)).length);
  const max=Math.max(1,base.length);
  const x=i=>32+i/60*405, y=n=>140-n/max*106;
  let path='M '+x(0)+' '+y(counts[0]);
  for(let i=1;i<counts.length;i++){if(counts[i]!==counts[i-1])path+=' H '+x(i)+' V '+y(counts[i]);}
  path+=' H '+x(60);
  const cx=x(state.margin),cy=y(counts[state.margin]);
  const ticks=[...new Set([max,Math.round(max/2),0])].map(n=>'<line class="grid" x1="32" x2="437" y1="'+y(n)+'" y2="'+y(n)+'"/><text class="axis" x="17" y="'+(y(n)+4)+'" text-anchor="end">'+n+'</text>').join('');
  const xticks=[0,15,30,45,60].map(i=>'<line class="grid" x1="'+x(i)+'" x2="'+x(i)+'" y1="28" y2="140"/><text class="axis" x="'+x(i)+'" y="162" text-anchor="middle">'+i+'%</text>').join('');
  const anchor=state.margin>38?'end':'start',tx=state.margin>38?cx-10:cx+10;
  const svg='<svg class="curve-hit" role="img" aria-label="'+counts[state.margin]+' of '+base.length+' baseline courses retained at a '+state.margin+' percent increase" viewBox="0 0 458 171" preserveAspectRatio="none"><defs><linearGradient id="curve-fill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#a58ced" stop-opacity=".23"/><stop offset="1" stop-color="#6E56CF" stop-opacity=".02"/></linearGradient></defs>'+ticks+xticks+'<path d="'+path+' V 140 H 32 Z" fill="url(#curve-fill)"/><path d="'+path+'" fill="none" stroke="#C4B5FD" stroke-width="3" stroke-linejoin="round"/><line x1="'+cx+'" x2="'+cx+'" y1="'+cy+'" y2="140" stroke="#b5a6f0" stroke-width="1" stroke-dasharray="4 5"/><circle cx="'+cx+'" cy="'+cy+'" r="5.5" stroke="#211b34" stroke-width="2" fill="#e5d8ff"/><text class="tip-label" x="'+tx+'" y="'+(cy-11)+'" text-anchor="'+anchor+'">'+counts[state.margin]+' '+(counts[state.margin]===1?'course':'courses')+'</text></svg>';
  $('curve').innerHTML=svg;
}
function render(persist=false) {
  const result=solvePlan(state.courses,state);
  const onlyExamples=state.courses.length && state.courses.every(c=>demoCourses.some(sample=>sample.id===c.id && sample.title===c.title));
  $('round-kind').textContent=onlyExamples?'Fictional sample courses':'Practice round';
  renderList(result);renderWallet(result);renderCurve();
  $('margin').value=state.margin;$('margin').style.setProperty('--fill',state.margin/60*100+'%');$('margin-value').value='+'+state.margin+'%';
  renderDebrief($('stress-test'),state.courses,{budget:state.budget,margin:state.margin},id=>promote(id));
  renderSidebar();renderDetails();renderFriendsTab();
  if(persist)save();
}
$('add').onclick=()=>editor();
$('edit-budget').onclick=()=>openBudgetEditor(state.budget,value=>{state.budget=value;render(true);announce('Budget set to '+value+' points.');});
$('margin').addEventListener('input',e=>{state.margin=Number(e.target.value);render(true);});
$('margin').addEventListener('change',()=>announce($('in-plan').textContent+' courses fit at a '+state.margin+' percent increase.'));
$('curve').addEventListener('click',event=>{
  const box=$('curve').querySelector('svg').getBoundingClientRect();
  state.margin=Math.min(60,Math.max(0,Math.round((((event.clientX-box.left)/box.width*458)-32)/405*60)));render(true);
  announce('Bid increase set to '+state.margin+' percent.');
});
const info=$('info-dialog');
function openInfo(title,html){
  $('info-title').textContent=title;$('info-content').innerHTML=html;info.showModal();$('info-close').focus();
}
$('info-close').onclick=()=>info.close();info.addEventListener('click',ev=>{if(ev.target===info){const b=info.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)info.close();}});
const sources='<ul><li><a href="https://www.unisg.ch/en/studying/studying-at-hsg/course-choice-and-exams/" target="_blank" rel="noopener">HSG course choice, exams and the official SHSG Biddit app</a></li><li><a href="https://www.unisg.ch/fileadmin/user_upload/HSG_ROOT/_Kernauftritt_HSG/Studium/Austauschprogramme/Incoming_Gaststudierende/MB_Bidding_Guest_Bachelor_Master_ab_Jan2026_E.pdf" target="_blank" rel="noopener">HSG bidding fact sheet for visiting students</a></li><li><a href="https://www.reddit.com/r/UniSG/comments/1ipzlp9/" target="_blank" rel="noopener">Student discussion about competition for exchange courses</a></li></ul>';
$('guide').onclick=()=>openInfo('Field guide','<ol><li><strong>Set your point wallet.</strong> The sample starts with 1,000 points, the HSG guest-student allocation. Enter the balance for your own round.</li><li><strong>Rank your courses.</strong> Open a course to change its estimate, weekly meetings or priority. Add your own courses from Compass.</li><li><strong>Rehearse the round.</strong> Raise demand to increase every estimate. The model reserves points in priority order and skips any course that conflicts or exceeds the balance.</li><li><strong>Try a Plan B.</strong> Preview the trade-off before moving a skipped course to first priority.</li></ol><p>The times, credits and bids in the sample are fictional. Your changes are stored in this browser. Actual course bids are submitted in Compass.</p>');
$('chart-help').onclick=()=>openInfo('Reading course retention','<p>The curve counts how many of the courses that fit at a 0% increase still fit when all bid estimates rise together. A step down marks a change in your original plan.</p><p>Click the chart or use the Demand shift slider to inspect a scenario. The model uses your own estimates and weekly times. It does not predict seats or lottery outcomes.</p>');
$('sources').onclick=()=>openInfo('Sources & model','<p>This independent hackathon project explores a question raised by incoming HSG students: how far can a limited bidding budget stretch when demand changes?</p><p>For each scenario, Biddit rounds each increased estimate up to a whole point and reserves that bid if the course fits. The wallet shows planned bids. Actual allocation, tie-breaking, refunds and prices are determined in Compass.</p>'+sources);
$('reset').onclick=()=>{openInfo('Restore the sample plan?','<p>This replaces your course list, point wallet and demand shift on this device with the fictional example round.</p><div class="dialog-actions"><button class="guide-btn" id="cancel-reset">Keep my plan</button><button class="primary" id="confirm-reset">Restore sample</button></div>');$('cancel-reset').onclick=()=>info.close();$('confirm-reset').onclick=()=>{state=newState();render(true);info.close();announce('Sample plan restored.');};};

/* ---------- Biddit+ additions: catalog sidebar, tabs, course details, friends ---------- */
const friendsData = loadFriends();
let activeCourse = null;
const inPlan = id => state.courses.some(c => c.id === id);
const whenText = c => c.meetings.map(m => m.day + ' ' + m.start + '–' + m.end).join(', ') || 'Time to be confirmed';

function togglePlan(id) {
  const course = catalogById.get(id);
  if (!course) return;
  if (inPlan(id)) {
    state.courses = state.courses.filter(c => c.id !== id);
    announce(course.title + ' removed from your Bid Coach plan.');
  } else {
    const { title, category, ects, estimate, meetings } = course;
    state.courses.push(structuredClone({ id, title, category, ects, estimate, meetings }));
    announce(course.title + ' added to your Bid Coach plan.');
  }
  render(true);
}

/* Tabs */
const tabs = ['details', 'coach', 'friends'];
function showTab(name) {
  for (const t of tabs) {
    $('tab-' + t).setAttribute('aria-selected', String(t === name));
    $('tab-' + t).tabIndex = t === name ? 0 : -1;
    $('panel-' + t).hidden = t !== name;
  }
}
for (const t of tabs) $('tab-' + t).addEventListener('click', () => showTab(t));
$('workspace-tabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = tabs.findIndex(t => $('tab-' + t).getAttribute('aria-selected') === 'true');
  const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  showTab(next); $('tab-' + next).focus();
});

/* Sidebar catalog with filters */
for (const cat of [...new Set(catalog.map(c => c.category))].sort()) $('f-category').add(new Option(cat, cat));
for (const id of ['f-category', 'f-ects', 'f-lang', 'f-day']) $(id).addEventListener('change', renderSidebar);
$('f-search').addEventListener('input', renderSidebar);

function renderSidebar() {
  const cat = $('f-category').value, ects = $('f-ects').value, lang = $('f-lang').value, freeDay = $('f-day').value;
  const q = $('f-search').value.trim().toLowerCase();
  const list = catalog.filter(c =>
    (!cat || c.category === cat) && (!ects || c.ects === Number(ects)) && (!lang || c.lang === lang) &&
    (!freeDay || !c.meetings.some(m => m.day === freeDay)) &&
    (!q || c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)));
  const box = $('catalog-list');
  if (!list.length) { box.replaceChildren(el('p', 'cat-empty', 'No courses match these filters.')); return; }
  box.replaceChildren(...list.map(c => {
    const row = el('div', 'cat-item' + (activeCourse === c.id ? ' active' : ''));
    const main = el('button', 'cat-main'); main.type = 'button';
    main.append(el('span', 'cat-title', c.title));
    const meta = el('span', 'cat-meta');
    meta.append(el('span', '', c.ects + ' ECTS'), el('span', '', c.category), el('span', '', (c.meetings[0]?.day ?? '') + ' ' + (c.meetings[0]?.start ?? '')));
    const pals = friendsTaking(friendsData, c.id).length;
    if (pals) meta.append(el('span', 'cat-friends', '👥 ' + pals));
    main.append(meta);
    main.addEventListener('click', () => { activeCourse = c.id; renderSidebar(); renderDetails(); showTab('details'); });
    const added = inPlan(c.id);
    const add = el('button', 'cat-add' + (added ? ' on' : ''), added ? '✓' : '+'); add.type = 'button';
    add.setAttribute('aria-label', (added ? 'Remove ' : 'Add ') + c.title + (added ? ' from' : ' to') + ' your Bid Coach plan');
    add.title = added ? 'In your Bid Coach plan (click to remove)' : 'Add to Bid Coach plan';
    add.addEventListener('click', () => togglePlan(c.id));
    row.append(main, add);
    return row;
  }));
}

/* Course details */
function renderDetails() {
  const box = $('details');
  const c = activeCourse && catalogById.get(activeCourse);
  if (!c) {
    const empty = el('div', 'details-empty');
    empty.append(el('h3', '', 'Select a course to see its details'), el('p', '', 'Click any course in the list on the left to see its times, past prices and which friends picked it.'));
    box.replaceChildren(empty); return;
  }
  const head = el('div', 'd-head');
  head.append(el('h2', '', c.title), el('p', 'd-meta', c.ects + ' ECTS · ' + c.category + ' · ' + (c.lang === 'DE' ? 'German' : 'English')));
  const grid = el('div', 'd-grid');

  const when = el('section', 'card'); when.append(el('h3', '', 'Weekly meetings'));
  const ul = el('ul', 'meet-list'); for (const m of c.meetings) ul.append(el('li', '', m.day + ' · ' + m.start + '–' + m.end));
  when.append(ul);

  const prices = el('section', 'card'); prices.append(el('h3', '', 'Past prices (sample)'));
  const bars = el('div', 'price-bars'); const top = Math.max(...c.pastPrices, 1);
  c.pastPrices.forEach((p, i) => {
    const b = el('div'); b.style.height = Math.max(4, p / top * 100) + '%';
    b.append(el('b', '', String(p)), el('span', '', 'Round ' + (i + 1))); bars.append(b);
  });
  const high = Math.max(...c.pastPrices);
  prices.append(bars, el('p', 'muted', high === 0 ? 'Never full in past rounds: a minimal bid was enough.' : 'Highest past price: ' + high + ' pts. Your model bid: ' + c.estimate + ' pts.'));

  const pals = el('section', 'card'); pals.append(el('h3', '', 'Friends taking it'));
  const who = friendsTaking(friendsData, c.id);
  if (who.length) { const people = el('div', 'people'); for (const f of who) people.append(el('span', 'person', '👥 ' + f.name)); pals.append(people); }
  else pals.append(el('p', 'muted', 'None of your friends picked this yet. Add friends in the Friends tab.'));

  grid.append(when, prices, pals);
  const actions = el('div', 'd-actions');
  const add = el('button', 'primary', inPlan(c.id) ? '✓ In your Bid Coach plan — remove' : '+ Add to Bid Coach plan');
  add.addEventListener('click', () => togglePlan(c.id));
  const open = el('button', 'guide-btn', 'Open Bid Coach'); open.style.marginLeft = '0';
  open.addEventListener('click', () => showTab('coach'));
  actions.append(add, open);
  box.replaceChildren(head, grid, actions);
}

/* Friends tab */
$('me-name').value = friendsData.me;
$('me-name').addEventListener('input', e => { friendsData.me = e.target.value.slice(0, 30); saveFriends(friendsData); });
function message(id, text, isError = false) { $(id).textContent = text; $(id).classList.toggle('err', isError); }

$('share-link').addEventListener('click', async () => {
  const courses = state.courses.map(c => c.id).filter(id => catalogById.has(id));
  if (!courses.length) { message('share-msg', 'Add courses from the list on the left first.', true); return; }
  const bids = $('share-bids').checked ? Object.fromEntries(state.courses.filter(c => catalogById.has(c.id)).map(c => [c.id, c.estimate])) : null;
  const link = location.href.split('#')[0] + '#plan=' + encodePlan({ name: friendsData.me, courses, bids });
  try { await navigator.clipboard.writeText(link); message('share-msg', 'Link copied. Send it to your friends!'); }
  catch { message('share-msg', link); }
});
$('add-friend').addEventListener('click', () => {
  const friend = decodePlan($('friend-link').value);
  if (!friend) { message('friend-msg', "That doesn't look like a Biddit+ share link.", true); return; }
  addFriend(friendsData, friend); $('friend-link').value = '';
  message('friend-msg', 'Added ' + friend.name + '’s plan.'); render();
});

function renderFriendsTab() {
  const count = friendsData.friends.length;
  $('friend-count').hidden = !count; $('friend-count').textContent = count;
  const list = $('friend-list');
  list.replaceChildren(...friendsData.friends.map(f => {
    const row = el('div', 'friend-row');
    const common = f.courses.filter(inPlan).length;
    row.append(el('strong', '', '👥 ' + f.name), el('span', '', f.courses.length + ' courses · ' + common + ' in common'));
    const rm = el('button', '', '×'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + f.name);
    rm.addEventListener('click', () => { friendsData.friends = friendsData.friends.filter(x => x !== f); saveFriends(friendsData); render(); });
    row.append(rm); return row;
  }));
  const ids = [...new Set(friendsData.friends.flatMap(f => f.courses))]
    .sort((a, b) => friendsTaking(friendsData, b).length - friendsTaking(friendsData, a).length);
  const together = $('together');
  if (!ids.length) { together.replaceChildren(el('p', 'muted', 'Once you add a friend, their courses show up here.')); return; }
  together.replaceChildren(...ids.map(id => {
    const c = catalogById.get(id);
    const row = el('div', 'together-row');
    const info = el('div'); info.append(el('div', 't-title', c.title), el('div', 't-meta', c.ects + ' ECTS · ' + whenText(c)));
    const people = el('div', 'people');
    for (const f of friendsTaking(friendsData, id)) {
      const bid = f.bids[id]; people.append(el('span', 'person', f.name + (bid != null ? ' · ' + bid + ' pts' : '')));
    }
    const added = inPlan(id);
    const btn = el('button', 'small-btn' + (added ? ' on' : ''), added ? '✓ In my plan' : '+ Join'); btn.type = 'button';
    btn.addEventListener('click', () => togglePlan(id));
    row.append(info, people, btn); return row;
  }));
}

/* Opened a friend's share link? Add them and jump to the Friends tab. */
const incoming = decodePlan(location.hash);
if (incoming) {
  addFriend(friendsData, incoming);
  $('friend-banner').hidden = false;
  $('friend-banner').textContent = '👋 You opened ' + incoming.name + '’s plan (' + incoming.courses.length + ' courses). Their picks are below — join a course to take it together.';
  history.replaceState(null, '', location.pathname + location.search);
  showTab('friends');
}

render();save();
