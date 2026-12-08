// Fictional course catalog for the demo sidebar.
// It reuses the rehearsal's example courses and adds invented past prices
// (points needed in three earlier rounds), language and extra courses.
// None of these figures are real HSG data.
import { demoCourses } from './engine.mjs';

const extra = {
  venture:      { lang: 'EN', pastPrices: [210, 240, 280] },
  behavioral:   { lang: 'EN', pastPrices: [150, 200, 170] },
  negotiation:  { lang: 'EN', pastPrices: [120, 180, 150] },
  strategy:     { lang: 'EN', pastPrices: [90, 140, 120] },
  analytics:    { lang: 'EN', pastPrices: [60, 120, 100] },
  storytelling: { lang: 'EN', pastPrices: [40, 70, 95] },
  markets:      { lang: 'DE', pastPrices: [110, 160, 140] },
  climate:      { lang: 'EN', pastPrices: [80, 100, 130] },
};

const more = [
  { id: 'ml-business', title: 'Machine Learning for Business', category: 'Data Science', ects: 6, estimate: 300, lang: 'EN', pastPrices: [240, 310, 330], meetings: [{ day: 'Thu', start: '14:15', end: '18:00' }] },
  { id: 'corp-finance', title: 'Corporate Finance II', category: 'Finance', ects: 4, estimate: 140, lang: 'EN', pastPrices: [100, 150, 130], meetings: [{ day: 'Mon', start: '10:15', end: '12:00' }] },
  { id: 'brand', title: 'Brand Management', category: 'Marketing', ects: 3, estimate: 40, lang: 'DE', pastPrices: [0, 30, 50], meetings: [{ day: 'Fri', start: '08:15', end: '10:00' }] },
  { id: 'tech-law', title: 'Tech Law and AI Regulation', category: 'Law', ects: 3, estimate: 160, lang: 'EN', pastPrices: [120, 170, 190], meetings: [{ day: 'Tue', start: '16:15', end: '18:00' }] },
  { id: 'family-biz', title: 'Family Business', category: 'Entrepreneurship', ects: 3, estimate: 10, lang: 'DE', pastPrices: [10, 0, 0], meetings: [{ day: 'Mon', start: '16:15', end: '18:00' }] },
  { id: 'consulting', title: 'Consulting Case Workshop', category: 'Strategy', ects: 3, estimate: 320, lang: 'EN', pastPrices: [280, 350, 390], meetings: [{ day: 'Wed', start: '08:15', end: '10:00' }] },
  { id: 'game-theory', title: 'Game Theory', category: 'Economics', ects: 4, estimate: 80, lang: 'EN', pastPrices: [70, 60, 90], meetings: [{ day: 'Thu', start: '10:15', end: '12:00' }] },
  { id: 'circular', title: 'Circular Economy', category: 'Sustainability', ects: 3, estimate: 10, lang: 'EN', pastPrices: [0, 0, 20], meetings: [{ day: 'Tue', start: '08:15', end: '10:00' }] },
];

export const catalog = [
  ...demoCourses.map(course => ({ ...structuredClone(course), ...extra[course.id] })),
  ...more,
];

export const catalogById = new Map(catalog.map(course => [course.id, course]));

/** Where a bid sits against the (fictional) past prices of a course. */
export function priceCheck(course, bid) {
  const past = catalogById.get(course.id)?.pastPrices;
  if (!past?.length) return null;
  const low = Math.min(...past), high = Math.max(...past);
  if (high === 0) return { level: 'safe', text: 'Never full before', low, high };
  if (bid > high) return { level: 'safe', text: 'Above all past prices', low, high };
  if (bid >= low) return { level: 'mid', text: 'Within past range', low, high };
  return { level: 'risky', text: 'Below past prices', low, high };
}
