import { button, categoryText, courseType, dateText, element as el, groupText, number, poolText, slotText, sourceLink, t, weekday } from './ui.mjs';

const dialog = document.getElementById('dialog');
const body = document.getElementById('dialog-body');
const dismiss = document.getElementById('dialog-close');
let returnFocus = null;

export function closeDialog() {
  dialog.close();
}

dismiss.addEventListener('click', closeDialog);
dialog.addEventListener('close', () => {
  document.documentElement.classList.remove('modal-open');
  if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  else {
    const replacement = returnFocus?.id ? document.getElementById(returnFocus.id) : null;
    (replacement || document.getElementById('nav-plan')).focus({preventScroll:true});
  }
});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeDialog();
});

export function openDialog(title, ...content) {
  if (!dialog.open) returnFocus = document.activeElement;
  document.getElementById('dialog-title').textContent = title;
  dismiss.setAttribute('aria-label',t('Schliessen','Close'));
  body.replaceChildren(...content);
  if (!dialog.open) {
    document.documentElement.classList.add('modal-open');
    dialog.showModal();
  }
  const focus = body.querySelector('[autofocus]') || dismiss;
  focus.focus({preventScroll:true});
}

function field(label, input) {
  const wrapper = el('label','field');
  wrapper.append(el('span','',label),input);
  return wrapper;
}

function numericInput(name, value, max = 1000000) {
  const input = el('input');
  input.type='number';
  input.name=name;
  input.required=true;
  input.min='0';
  input.max=String(max);
  input.step='1';
  input.value=String(value);
  return input;
}

function actions(form, submitTitle, secondary) {
  const row = el('div','form-actions');
  row.append(secondary || button(t('Abbrechen','Cancel'),'secondary',closeDialog));
  const submit = el('button','primary',submitTitle);
  submit.type='submit';
  row.append(submit);
  form.append(row);
}

export function editBudget(pool, value, save) {
  const form = el('form','editor-form');
  const amount = numericInput('budget',value);
  amount.autofocus = true;
  form.append(field(poolText(pool) + t(' · verfügbare Punkte',' · available points'),amount),
    el('p','muted',t('Übernimm deinen aktuellen Punktestand aus Compass.','Use the points shown in your Compass account.')));
  actions(form,t('Budget speichern','Save budget'));
  form.onsubmit = event => { event.preventDefault(); save(amount.valueAsNumber); closeDialog(); };
  openDialog(t('Punktebudget ändern','Edit points budget'),form);
}

function schedule(course) {
  const details = el('details','schedule');
  const summary = el('summary','',t('Alle Termine','All meetings')+' ('+course.meetings.length+')');
  const dates = el('ul');
  for (const meet of course.meetings) {
    dates.append(el('li','',(meet.date ? weekday(meet.day)+' '+dateText(meet.date) : weekday(meet.day))+' · '+meet.start+'–'+meet.end));
  }
  details.append(summary,dates);
  return details;
}

function priorityField(rank, size) {
  const input = el('select');
  input.name='priority';
  for (let pos=1;pos<=size;pos++) input.add(new Option(String(pos),String(pos)));
  input.value=String(rank);
  return input;
}

function removeControl(onRemove) {
  const del = button(t('Entfernen','Remove'),'danger',()=>{
    if (del.dataset.confirm === 'yes') {onRemove(); closeDialog(); }
    else {del.dataset.confirm='yes';del.textContent=t('Entfernen bestätigen','Confirm removal');}
  });
  return del;
}

export function editCatalogueCourse({listing, initialId, current, entries, save, remove}) {
  const form = el('form','editor-form');
  const group = el('select');
  group.name='group';
  const already = new Set(entries.filter(entry=>entry.id!==current?.id).map(entry=>entry.id));
  for (const course of listing.sections) {
    const used = already.has(course.id);
    const opt = new Option(groupText(course)+' · '+slotText(course.meetings)+(used?t(' · im Plan',' · in plan'):''),course.id);
    opt.disabled=used; group.add(opt);
  }
  const firstAvailable = listing.sections.find(c=>!already.has(c.id));
  group.value = initialId && !already.has(initialId) ? initialId : firstAvailable?.id || '';
  const courseInfo = el('div','course-info');
  const rank = current ? entries.findIndex(item=>item.id===current.id)+1 : entries.length+1;
  const priority = priorityField(rank,current ? entries.length : entries.length+1);
  const estimate = numericInput('estimate',current?.estimate ?? 0);
  function refreshInfo() {
    const selected=listing.sections.find(c=>c.id===group.value);
    if (!selected) {courseInfo.replaceChildren();return;}
    const official=el('p','official-title', selected.baseTitle);
    const name=el('p','small-muted', [selected.code,categoryText(selected.category),selected.ects==null?t('Keine ECTS ausgewiesen','ECTS not listed'):number(selected.ects)+' ECTS'].join(' · '));
    courseInfo.replaceChildren(official,name,schedule(selected),sourceLink(selected));
  }
  group.onchange=refreshInfo;
  if (listing.sections.length>1) form.append(field(t('Kursgruppe','Course group'),group));
  form.append(courseInfo);
  refreshInfo();
  const pair=el('div','field-pair');
  pair.append(field(t('Dein Gebot in Punkten','Your bid in points'),estimate),field(t('Priorität im Plan','Plan priority'),priority));
  form.append(pair,el('p','muted',t('Die Punktzahl ist deine Annahme für diesen Probelauf.','This is your own bid estimate for this practice plan.')));
  actions(form,current?t('Änderungen speichern','Save changes'):t('Zum Plan hinzufügen','Add to plan'),current?removeControl(remove):null);
  form.onsubmit=event=>{
    event.preventDefault();
    if(!group.value || already.has(group.value))return;
    save({id:group.value,estimate:estimate.valueAsNumber},Number(priority.value));
    closeDialog();
  };
  openDialog(current?t('Kursgruppe bearbeiten','Edit course group'):t('Kursgruppe auswählen','Choose a course group'),form);
}

export function editCustom({entry,entries,save,remove,legacy}) {
  const data=entry?.custom;
  const form=el('form','editor-form');
  const title=el('input');
  title.name='title';title.required=true;title.maxLength=200;title.value=data?.title || '';title.autofocus=true;
  title.oninput=()=>title.setCustomValidity('');
  const estimate=numericInput('estimate',entry?.estimate ?? 0);
  const credits=numericInput('ects',data?.ects ?? 0,1000);credits.step='any';
  const pool=el('select');
  pool.name='pool';
  for(const key of legacy ? ['shared'] : ['core','context'])pool.add(new Option(poolText(key),key));
  pool.value=data?.pool || (legacy?'shared':'core');
  const rank=priorityField(entry?entries.findIndex(e=>e.id===entry.id)+1:entries.length+1,entries.length+(entry?0:1));
  const top=el('div','field-pair');
  top.append(field(t('Gebot in Punkten','Bid in points'),estimate),field('ECTS',credits));
  const setup=el('div','field-pair');
  setup.append(field(t('Punktekonto','Points account'),pool),field(t('Priorität','Priority'),rank));
  const meetings=el('div','custom-meetings');
  const add=button(t('+ Wochentermin','+ Weekly meeting'),'text-button',()=>addMeeting());
  function addMeeting(meeting) {
    const row=el('div','meeting-row');
    const day=el('select');
    day.name='weekday';
    for (const d of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])day.add(new Option(weekday(d),d));
    day.value=meeting?.day || 'Mon';
    const start=el('input');start.type='time';start.required=true;start.value=meeting?.start||'';
    const end=el('input');end.type='time';end.required=true;end.value=meeting?.end||'';
    const drop=button('×','close-button',()=>row.remove());drop.setAttribute('aria-label',t('Termin entfernen','Remove meeting'));
    row.append(field(t('Tag','Day'),day),field(t('Beginn','Start'),start),field(t('Ende','End'),end),drop);
    row.meeting={day,start,end};
    meetings.append(row);
  }
  for(const meet of data?.meetings||[])addMeeting(meet);
  form.oninput=()=>{for(const node of meetings.children)node.meeting.end.setCustomValidity('');};
  form.append(field(t('Kurstitel','Course title'),title),top,setup,meetings,add);
  actions(form,t('Speichern','Save'),entry?removeControl(remove):null);
  form.onsubmit=event=>{
    event.preventDefault();
    title.setCustomValidity(title.value.trim()?'':t('Bitte gib einen Titel ein.','Enter a title.'));
    if(!title.reportValidity())return;
    const list=[];
    for(const node of meetings.children){
      const {day,start,end}=node.meeting;
      const clash=list.some(m=>m.day===day.value && m.start<end.value && start.value<m.end);
      end.setCustomValidity(start.value>=end.value || clash ? t('Prüfe die Reihenfolge und mögliche Überschneidungen.','Check the times and any overlapping meetings.'):'');
      if(!end.reportValidity())return;
      list.push({day:day.value,start:start.value,end:end.value});
    }
    const id=entry?.id || 'custom-'+crypto.randomUUID();
    const custom={id,title:title.value.trim(),category:'custom',meetings:list,ects:credits.valueAsNumber,pool:pool.value};
    save({id,estimate:estimate.valueAsNumber,custom},Number(rank.value));closeDialog();
  };
  openDialog(entry?t('Eigenen Termin bearbeiten','Edit custom course'):t('Eigenen Termin eintragen','Add a custom course'),form);
}
