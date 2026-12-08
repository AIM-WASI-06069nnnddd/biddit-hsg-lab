import { demoCourses } from './engine.mjs';

const weekdays = [
  ['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'],
  ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday'],
];

// Keep the trigger accessible even if saving re-renders the planner's rows.
function modal(title, body, action) {
  for (const previous of document.querySelectorAll('dialog.be-modal')) {
    if (previous.open) previous.close();
    previous.remove();
  }
  const trigger = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'be-modal';
  dialog.setAttribute('aria-labelledby', 'be-title');
  dialog.innerHTML = `
    <form class="be-form">
      <div class="be-header"><h2 id="be-title"></h2><button type="button" class="be-close" aria-label="Close editor">×</button></div>
      <div class="be-body">${body}</div>
      <div class="be-footer"><button class="be-button be-cancel" type="button">Cancel</button><button class="be-button be-primary" type="submit"></button></div>
    </form>`;
  const find = selector => dialog.querySelector(selector);
  find('h2').textContent = title;
  find('[type="submit"]').textContent = action;
  find('.be-close').onclick = find('.be-cancel').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (document.querySelector('dialog.be-modal[open]')) return;
    document.documentElement.classList.remove('be-lock');
    if (trigger?.isConnected) {
      trigger.focus({ preventScroll: true });
      return;
    }
    if (!trigger) return;
    const markers = Array.from(trigger.attributes).filter(({ name }) => name === 'id' || name.startsWith('data-'));
    const selector = markers.map(({ name, value }) => '[' + CSS.escape(name) + '="' + CSS.escape(value) + '"]').join('');
    const replacement = selector && document.querySelector(trigger.tagName + selector);
    replacement?.focus?.({ preventScroll: true });
  }, { once: true });
  document.body.append(dialog);
  function show() {
    document.documentElement.classList.add('be-lock');
    dialog.showModal();
  }
  return { dialog, form: find('form'), find, show };
}

function validateWhole(input) {
  input.setCustomValidity(Number.isSafeInteger(input.valueAsNumber) && input.valueAsNumber >= 0 && input.valueAsNumber <= 1_000_000
    ? '' : 'Enter a whole number from 0 to 1,000,000 points.');
  return input.reportValidity();
}

export function openBudgetEditor(budget, onSave) {
  const { dialog, form, find, show } = modal('Edit point budget', `
    <label class="be-field">Available bidding points<input name="budget" type="number" inputmode="numeric" min="0" max="1000000" step="1" required autofocus></label>
    <p class="be-help">Use the number of points available in the bidding round you want to rehearse.</p>
  `, 'Save budget');
  const input = find('[name="budget"]');
  input.value = budget;
  input.oninput = () => input.setCustomValidity('');
  form.onsubmit = event => {
    event.preventDefault();
    if (!validateWhole(input)) return;
    dialog.close();
    onSave(input.valueAsNumber);
  };
  show();
}

const editorFields = `
  <label class="be-field be-starter" hidden>Start with<select name="starter"><option value="">My own course</option></select></label>
  <label class="be-field">Course title<input type="text" name="title" maxlength="200" placeholder="e.g. Venture Building" required autofocus></label>
  <div class="be-pair">
    <label class="be-field">Estimated bid <span class="be-unit">points</span><input type="number" name="estimate" min="0" max="1000000" step="1" inputmode="numeric" required></label>
    <label class="be-field">Credits <span class="be-unit">ECTS</span><input type="number" name="ects" min="0" max="1000" step="any" inputmode="decimal" required></label>
  </div>
  <label class="be-field">Subject <span class="be-unit">optional</span><input name="category" maxlength="80" type="text" placeholder="e.g. Management"></label>
  <section class="be-section" aria-labelledby="be-schedule-title">
    <div class="be-section-head"><h3 id="be-schedule-title">Weekly meetings</h3><button type="button" class="be-link" data-add>+ Add meeting</button></div>
    <div data-meetings></div><p class="be-help be-empty" hidden>No meeting times entered. Timetable clashes cannot be checked for this course.</p>
  </section>
  <section class="be-section be-order" hidden aria-labelledby="be-order-title">
    <div class="be-section-head"><h3 id="be-order-title">Wishlist priority</h3><span class="be-position" aria-live="polite"></span></div>
    <div class="be-move-group"><button type="button" class="be-button" data-move="-1">Move up</button><button type="button" class="be-button" data-move="1">Move down</button></div>
  </section>
  <div class="be-remove-area" hidden><button type="button" class="be-remove">Remove course</button><span class="be-help" aria-live="polite"></span></div>
`;

function meetingRow(meeting) {
  const row = document.createElement('div');
  row.className = 'be-meeting';
  row.innerHTML = `<label class="be-field">Day<select data-day></select></label>
    <label class="be-field">Start<input data-start type="time" required></label>
    <label class="be-field">End<input data-end type="time" required></label>
    <button type="button" class="be-drop" aria-label="Remove meeting" title="Remove meeting">×</button>`;
  const select = row.querySelector('select');
  for (const [code, name] of weekdays) select.add(new Option(name, code));
  select.value = meeting.day;
  row.querySelector('[data-start]').value = meeting.start;
  row.querySelector('[data-end]').value = meeting.end;
  return row;
}

export function openCourseEditor({ course = null, courses, onSave, onRemove, onMove }) {
  const editing = Boolean(course);
  const { dialog, form, find, show } = modal(editing ? 'Edit course' : 'Add a course', editorFields, editing ? 'Save changes' : 'Add to wishlist');
  const { starter, title, estimate, ects, category } = form.elements;
  const meetingsList = find('[data-meetings]');
  const emptyNote = find('.be-empty');
  const candidates = demoCourses.filter(sample => !courses.some(existing => existing.id === sample.id));
  const blank = { title: '', category: '', estimate: '', ects: '', meetings: [] };
  const used = new Set(courses.map(item => item.id));
  let customId;
  function ownId() {
    while (!customId || used.has(customId)) {
      customId = 'custom-' + (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
    }
    return customId;
  }

  function appendMeeting(meeting, focus) {
    const row = meetingRow(meeting);
    row.querySelector('.be-drop').onclick = () => {
      row.remove();
      for (const input of meetingsList.querySelectorAll('[data-end]')) input.setCustomValidity('');
      emptyNote.hidden = Boolean(meetingsList.childElementCount);
      find('[data-add]').focus();
    };
    meetingsList.append(row);
    emptyNote.hidden = true;
    if (focus) row.querySelector('select').focus();
  }

  function loadFields(data) {
    title.value = data.title;
    estimate.value = data.estimate;
    ects.value = data.ects;
    category.value = data.category || '';
    meetingsList.replaceChildren();
    emptyNote.hidden = false;
    for (const meeting of data.meetings) appendMeeting(meeting, false);
    title.setCustomValidity('');
    estimate.setCustomValidity('');
  }

  loadFields(course ?? blank);
  if (!editing && candidates.length) {
    const samples = document.createElement('optgroup');
    samples.label = 'Fictional example courses';
    for (const sample of candidates) samples.append(new Option(sample.title, sample.id));
    starter.append(samples);
    find('.be-starter').hidden = false;
    starter.onchange = () => loadFields(candidates.find(item => item.id === starter.value) ?? blank);
  }

  find('[data-add]').onclick = () => appendMeeting({ day: 'Mon', start: '', end: '' }, true);
  form.addEventListener('input', () => {
    title.setCustomValidity('');
    estimate.setCustomValidity('');
    for (const input of meetingsList.querySelectorAll('[data-end]')) input.setCustomValidity('');
  });

  if (editing && onMove) {
    let position = courses.findIndex(entry => entry.id === course.id);
    const up = find('[data-move="-1"]');
    const down = find('[data-move="1"]');
    const refreshPosition = () => {
      find('.be-position').textContent = (position + 1) + ' of ' + courses.length;
      up.disabled = position <= 0;
      down.disabled = position >= courses.length - 1;
    };
    if (position >= 0) {
      find('.be-order').hidden = false;
      refreshPosition();
      for (const button of [up, down]) {
        button.onclick = () => {
          const delta = Number(button.dataset.move);
          onMove(course.id, delta);
          position += delta;
          refreshPosition();
          if (button.disabled) (delta < 0 ? down : up).focus();
        };
      }
    }
  }

  if (editing && onRemove) {
    const area = find('.be-remove-area');
    const remove = find('.be-remove');
    area.hidden = false;
    let confirming = false;
    remove.onclick = () => {
      if (confirming) {
        dialog.close();
        onRemove(course.id);
      } else {
        confirming = true;
        remove.textContent = 'Confirm removal';
        area.querySelector('span').textContent = 'Remove this course from your wishlist?';
      }
    };
  }

  form.onsubmit = event => {
    event.preventDefault();
    const name = title.value.trim();
    title.setCustomValidity(name ? '' : 'Enter a course title.');
    if (!title.reportValidity() || !validateWhole(estimate)) return;
    const meetings = [];
    for (const row of meetingsList.children) {
      const day = row.querySelector('[data-day]').value;
      const start = row.querySelector('[data-start]').value;
      const endInput = row.querySelector('[data-end]');
      const end = endInput.value;
      const simultaneous = meetings.some(other => other.day === day && start < other.end && other.start < end);
      endInput.setCustomValidity(start >= end ? 'End time must follow start time.' : simultaneous ? 'This meeting overlaps another meeting for this course.' : '');
      if (!endInput.reportValidity()) return;
      meetings.push({ day, start, end });
    }
    const id = course?.id ?? (starter.value || ownId());
    const duplicates = courses.filter(existing => existing.id === id).length;
    if (duplicates > (editing ? 1 : 0)) {
      title.setCustomValidity('This course is already in your wishlist.');
      title.reportValidity();
      return;
    }
    const updated = { ...course, id, title: name, category: category.value.trim() || 'Custom', estimate: estimate.valueAsNumber, ects: ects.valueAsNumber, meetings };
    dialog.close();
    onSave(updated);
  };
  show();
}
