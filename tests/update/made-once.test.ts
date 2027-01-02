// The outline of a tile and the drawn marks are made once. The job never touches them, and they open with the rest.
import { expect, test } from 'vitest';
import { ROLES } from '../../src/engine/reference.ts';
import { copies, dataFrom, madeOnce, pair, pointsOf } from './made-up.ts';

const data = dataFrom(copies([pair({ id: '10100000000' })]));

test('the outline, the marks and the colours of the types come out as they were written', () => {
  expect(data.outline).toEqual(madeOnce.outline);
  expect(data.types.Fairy).toEqual([204, 114, 146]);
  expect(data.marks.stars.marks.map((mark) => mark.value)).toEqual(['lit', 'unlit']);
});

test('the icon of each role is compared like a picture: a colour where it is opaque, and nothing elsewhere', () => {
  expect(data.roles.count).toBe(ROLES.length);
  const sprint = pointsOf(data.roles, ROLES.indexOf('Sprint'));
  expect(sprint).toHaveLength(16 * 12);
  expect(sprint[17]).toEqual([10, 20, 30]);
  expect(sprint[191]).toEqual([40, 50, 60]);
  expect(sprint.filter((point) => point === null)).toHaveLength(190);
});
