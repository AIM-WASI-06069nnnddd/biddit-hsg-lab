import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDebrief } from '../debrief.mjs';

const course = (id, estimate, options = {}) => ({ id, title: id, meetings: [], ects: 3, estimate, ...options });

test('reports the first whole-percentage threshold, including independently rounded bids', () => {
  const courses = [course('A', 100), course('B', 80), course('C', 10)];
  const analysis = analyzeDebrief(courses, { budget: 200, margin: 0 });
  assert.equal(analysis.firstDrop.increase, 6);
  assert.deepEqual(analysis.firstDrop.lost.map(entry => entry.id), ['C']);
  assert.deepEqual(analysis.scenarios.map(({ increase }) => increase), [0, 15, 30]);
});

test('shock is added to existing global and custom buffers', () => {
  const courses = [course('A', 100), course('B', 100, { margin: 10 })];
  const result = analyzeDebrief(courses, { budget: 500, margin: 20 });
  assert.deepEqual(result.scenarios.map(scenario => scenario.result.selected.map(row => row.bid)),
    [[120, 110], [135, 125], [150, 140]]);
  assert.equal(courses[1].margin, 10);
});

test('a priority swap reveals the actual conflict, credit total and net changes', () => {
  const meetings = [{ day: 'Mon', start: '09:00', end: '10:00' }];
  const courses = [course('A', 100, { meetings, ects: 6 }), course('B', 50, { meetings }),
    course('C', 20), course('D', 500)];
  const { alternatives } = analyzeDebrief(courses, { budget: 150, margin: 0 });
  assert.deepEqual(alternatives.map(alt => alt.course.id), ['B']);
  assert.deepEqual(alternatives[0].gained.map(entry => entry.id), ['B']);
  assert.deepEqual(alternatives[0].lost.map(entry => entry.id), ['A']);
  assert.equal(alternatives[0].next.ects, 6);
  assert.equal(courses[0].id, 'A');
});

test('a substitution at unchanged course count is still a lost original course', () => {
  const courses = [course('A', 100), course('B', 20)];
  const analysis = analyzeDebrief(courses, { budget: 100, margin: 0 });
  assert.equal(analysis.scenarios[0].result.selected.length, analysis.scenarios[1].result.selected.length);
  assert.equal(analysis.firstDrop.increase, 1);
  assert.equal(analysis.firstDrop.lost[0].id, 'A');
});

test('handles empty plans, zero-price courses and courses above the full budget', () => {
  for (const courses of [[], [course('Free', 0)], [course('Expensive', 1000)]]) {
    const analysis = analyzeDebrief(courses, { budget: 0, margin: 15 });
    assert.equal(analysis.firstDrop, null);
    assert.deepEqual(analysis.alternatives, []);
  }
});
