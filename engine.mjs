// Invented examples for the rehearsal. Titles, meetings and estimates are illustrative.
export const demoCourses = [
  { id: 'venture', title: 'Venture Building', category: 'Entrepreneurship', ects: 4, estimate: 260, meetings: [{ day: 'Tue', start: '10:15', end: '12:00' }] },
  { id: 'behavioral', title: 'Behavioral Finance', category: 'Finance', ects: 4, estimate: 190, meetings: [{ day: 'Wed', start: '14:15', end: '16:00' }] },
  { id: 'negotiation', title: 'Negotiation Lab', category: 'Management', ects: 3, estimate: 165, meetings: [{ day: 'Tue', start: '11:15', end: '13:00' }] },
  { id: 'strategy', title: 'Competitive Strategy', category: 'Strategy', ects: 4, estimate: 135, meetings: [{ day: 'Thu', start: '08:15', end: '10:00' }] },
  { id: 'analytics', title: 'Decision Analytics', category: 'Data Science', ects: 6, estimate: 110, meetings: [{ day: 'Mon', start: '14:15', end: '16:00' }, { day: 'Fri', start: '10:15', end: '12:00' }] },
  { id: 'storytelling', title: 'Data Storytelling', category: 'Communication', ects: 3, estimate: 90, meetings: [{ day: 'Wed', start: '16:15', end: '18:00' }] },
  { id: 'markets', title: 'Markets and Institutions', category: 'Economics', ects: 4, estimate: 150, meetings: [{ day: 'Mon', start: '08:15', end: '10:00' }] },
  { id: 'climate', title: 'Climate Strategy Studio', category: 'Sustainability', ects: 3, estimate: 120, meetings: [{ day: 'Fri', start: '10:15', end: '12:00' }] },
];

const days = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function nonnegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(label + ' must be a nonnegative whole number.');
  }
  return value;
}

function validateMeetings(meetings) {
  if (!Array.isArray(meetings)) throw new TypeError('Meetings must be an array.');
  for (const { day, start, end } of meetings) {
    if (!days.has(day) || !clockTime.test(start) || !clockTime.test(end) || start >= end) {
      throw new RangeError('Each meeting needs a valid weekday and increasing HH:MM times.');
    }
  }
}

// Intervals are half-open: one meeting can start exactly when another ends.
function overlaps(first, second) {
  return first.some(a => second.some(b => a.day === b.day && a.start < b.end && b.start < a.end));
}

export function conflicts(firstCourse, secondCourse) {
  validateMeetings(firstCourse.meetings);
  validateMeetings(secondCourse.meetings);
  return overlaps(firstCourse.meetings, secondCourse.meetings);
}

/**
 * Rehearse one wishlist in priority order. A higher-ranked feasible course wins
 * every tie against lower ranks, even when those courses could yield more ECTS.
 * Bid estimates are supplied by the student and have no admissions probability.
 * All courses in one run share the same hypothetical points pool.
 */
export function solvePlan(courses, { budget = 1000, margin = 0 } = {}) {
  if (!Array.isArray(courses)) throw new TypeError('Courses must be a ranked array.');
  nonnegativeInteger(budget, 'Budget');
  nonnegativeInteger(margin, 'Margin');
  const seen = new Set();
  const selected = [];
  const skipped = [];
  let remaining = budget;
  let ects = 0;

  for (const [index, course] of courses.entries()) {
    if (typeof course?.id !== 'string' || !course.id.trim() || seen.has(course.id)) {
      throw new TypeError('Every course needs a unique, nonempty string ID.');
    }
    seen.add(course.id);
    validateMeetings(course.meetings);
    nonnegativeInteger(course.estimate, 'Bid estimate');
    const courseMargin = nonnegativeInteger(course.margin ?? margin, 'Course margin');
    const bufferProduct = nonnegativeInteger(course.estimate * courseMargin, 'Scaled buffer');
    const bid = nonnegativeInteger(course.estimate + Math.ceil(bufferProduct / 100), 'Buffered bid');
    const credits = course.ects ?? 0;
    if (!Number.isFinite(credits) || credits < 0) throw new RangeError('ECTS must be a nonnegative number.');

    const entry = { ...course, bid, rank: index + 1 };
    const conflictIds = selected.filter(other => overlaps(course.meetings, other.meetings)).map(other => other.id);
    if (conflictIds.length || bid > remaining) {
      skipped.push({ ...entry, reason: conflictIds.length ? 'conflict' : 'budget', conflictIds });
      continue;
    }
    selected.push(entry);
    remaining -= bid;
    ects += credits;
  }

  return { selected, skipped, spent: budget - remaining, remaining, budget, margin, ects };
}
