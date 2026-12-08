import assert from 'node:assert/strict';
import test from 'node:test';
import { conflicts, demoCourses, solvePlan } from '../engine.mjs';

const [venture, finance, negotiation, strategy, analytics, storytelling, markets, climate] = demoCourses;

test('wishlist order resolves a clash and a reorder reverses the result', () => {
  for (const order of [[venture, negotiation], [negotiation, venture]]) {
    const plan = solvePlan(order);
    assert.deepEqual(plan.selected.map(course => course.id), [order[0].id]);
    assert.equal(plan.skipped[0].reason, 'conflict');
    assert.deepEqual(plan.skipped[0].conflictIds, [order[0].id]);
  }
});

test('an unaffordable high priority course releases its time slot and points', () => {
  const plan = solvePlan([venture, negotiation, markets], { budget: 200 });
  assert.deepEqual(plan.selected.map(course => course.id), [negotiation.id]);
  assert.deepEqual(plan.skipped.map(course => course.reason), ['budget', 'budget']);
  assert.equal(plan.remaining, 35);
  assert.equal(plan.spent, 165);
});

test('buffers round up once and a course can override the default with zero', () => {
  const plan = solvePlan([
    { ...finance, estimate: 100 },
    { ...strategy, estimate: 11 },
    { ...storytelling, estimate: 50, margin: 0 },
  ], { budget: 173, margin: 10 });
  assert.deepEqual(plan.selected.map(course => course.bid), [110, 13, 50]);
  assert.equal(plan.remaining, 0);
  assert.equal(plan.ects, 11);
});

test('all meetings participate in conflict checks; adjoining slots fit', () => {
  assert.equal(conflicts(analytics, climate), true);
  assert.equal(conflicts(finance, { meetings: [{ day: 'Wed', start: '16:00', end: '18:00' }] }), false);
  assert.equal(conflicts(finance, { meetings: [{ day: 'Thu', start: '14:15', end: '16:00' }] }), false);
  const plan = solvePlan([analytics, climate], { budget: 1000 });
  assert.deepEqual(plan.skipped[0].conflictIds, ['analytics']);
});

test('every demo plan respects its timetable and budget without mutating inputs', () => {
  const original = structuredClone(demoCourses);
  for (const budget of [0, 1, 80, 260, 500, 1000, 5000]) {
    for (const margin of [0, 5, 20, 100]) {
      const plan = solvePlan(demoCourses, { budget, margin });
      assert.equal(plan.selected.length + plan.skipped.length, demoCourses.length);
      assert.equal(plan.spent, plan.selected.reduce((total, course) => total + course.bid, 0));
      assert.equal(plan.spent + plan.remaining, budget);
      assert.ok(plan.remaining >= 0);
      for (const [index, selected] of plan.selected.entries()) {
        assert.ok(plan.selected.slice(index + 1).every(other => !conflicts(selected, other)));
      }
    }
  }
  assert.deepEqual(demoCourses, original);
});

test('empty wishlist, invalid data and zero-point estimates have defined behavior', () => {
  assert.equal(solvePlan([], { budget: 500 }).remaining, 500);
  assert.equal(solvePlan([{ ...venture, estimate: 0 }], { budget: 0 }).selected.length, 1);
  assert.throws(() => solvePlan([venture, venture]), /unique/);
  assert.throws(() => solvePlan([venture], { budget: -1 }), /Budget/);
  assert.throws(() => solvePlan([{ ...venture, estimate: NaN }]), /estimate/);
  assert.throws(() => solvePlan([{ ...venture, meetings: [{ day: 'Mon', start: '12:00', end: '11:00' }] }]), /meeting/);
});
