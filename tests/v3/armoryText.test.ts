// The words on the Armory's cards (the Armory card round, 2026-12-02; the
// player: "just ONE statement what it is", then "a second statement for what
// the current upgrade does"). A card's blurb is one short plain statement;
// its "now" line (show) is a plain fact of two short lines at most, and what
// the card face has no room for is said in the confirm sheet (detail).

import { describe, expect, it } from 'vitest';
import { ARMORY, ARMORY_MAX, ARMORY_ORDER, armoryStats } from '../../src/v3/data/armory';

describe('the Armory card text', () => {
  it('every blurb is one short, plain statement (no level maths, no digits)', () => {
    expect(ARMORY_ORDER).toHaveLength(18);
    for (const id of ARMORY_ORDER) {
      const b = ARMORY[id].blurb;
      expect(b, id).not.toMatch(/[;:\d%]/);
      expect(b, id).not.toMatch(/\blevel|\blv\b|a level\b/i);
      expect(b.match(/[.!?]/g)?.length ?? 0, `${id}: one sentence, no full stop needed`).toBeLessThanOrEqual(1);
      expect(b, id).not.toMatch(/\.\s+\S/);
      expect(b.split(/\s+/).length, `${id}: ${b}`).toBeLessThanOrEqual(7);
      expect(b.length, `${id}: ${b}`).toBeLessThanOrEqual(40);
      expect(b[0], id).toBe(b[0].toUpperCase());
    }
  });

  it('every level\'s "now" line fits a card: two short lines, plain words', () => {
    for (const id of ARMORY_ORDER) {
      for (let l = 1; l <= ARMORY_MAX; l++) {
        const t = ARMORY[id].show(l);
        expect(t.length, `${id} ${l}: ${t}`).toBeLessThanOrEqual(50);
        expect(t, `${id} ${l}`).not.toMatch(/\bpx\b|reach \d|\bdmg\b|\bx\d/i);
        expect(t, `${id} ${l}`).not.toMatch(/[;:()]/);
        if (l > 1) expect(t, `${id} ${l} differs from ${l - 1}`).not.toBe(ARMORY[id].show(l - 1));
      }
    }
  });

  it('the Proximity Fuse says what it does: it pops on what a shell passes, wider a level', () => {
    expect(ARMORY.fuse.blurb).toMatch(/pass/);
    const snaps = [0, 1, 2, 3, 4, 5].map((l) => armoryStats({ fuse: l }).snap);
    expect(snaps[0]).toBe(0);
    for (let l = 2; l <= 5; l++) expect(snaps[l]).toBeGreaterThan(snaps[l - 1]);
    expect(ARMORY.fuse.show(3)).toMatch(/passes/);
  });

  it('Armor Piercing says what it does, more each level (log v87)', () => {
    expect(ARMORY.pierce.bay).toBe('gun');
    expect(ARMORY.pierce.blurb).toMatch(/through/);
    const ns = [0, 1, 2, 3, 4, 5].map((l) => armoryStats({ pierce: l }).pierce);
    const ds = [0, 1, 2, 3, 4, 5].map((l) => armoryStats({ pierce: l }).pierceDmg);
    expect(ns).toEqual([0, 1, 1, 1, 2, 3]);
    expect(ds).toEqual([0, 0.5, 0.75, 1, 1, 1]);
    expect(ARMORY.pierce.show(1)).toContain('50%');
    expect(ARMORY.pierce.show(3)).toContain('full hit');
    expect(ARMORY.pierce.show(5)).toContain('3 threats');
    expect(ARMORY.pierce.detail?.(2)).toMatch(/not blasts/);
  });

  it('Heavy Shells (log v88): more damage a level, slower at first, the speed coming back to normal, bigger shells', () => {
    expect(ARMORY.heavy.bay).toBe('gun');
    expect(ARMORY.heavy.blurb).toMatch(/hit harder/);
    const st = [0, 1, 2, 3, 4, 5].map((l) => armoryStats({ heavy: l }));
    expect(st.map((x) => x.hitDamage)).toEqual([1, 2, 3, 3, 4, 5]);
    expect(st[0].shell).toBe(1);
    const speed = st.map((x) => x.interceptorSpeed / armoryStats({}).interceptorSpeed);
    expect(speed[1]).toBeLessThan(1);
    for (let l = 2; l <= 5; l++) expect(speed[l]).toBeGreaterThan(speed[l - 1]);
    expect(speed[5]).toBe(1);
    for (let l = 2; l <= 5; l++) expect(st[l].shell).toBeGreaterThan(st[l - 1].shell);
    expect(ARMORY.heavy.show(1)).toBe('Hits for 2, 75% flight speed');
    expect(ARMORY.heavy.show(5)).toBe('Hits for 5, normal flight speed');
    // It is about the shell: nothing about the rack or the reload moves.
    expect(st[5].rack).toBe(armoryStats({}).rack);
    expect(st[5].reload).toBe(armoryStats({}).reload);
    // Fast Motors multiplies on top of the slowdown.
    expect(armoryStats({ heavy: 1, motor: 5 }).interceptorSpeed).toBeCloseTo(armoryStats({}).interceptorSpeed * 2 * 0.75, 6);
    // Heavy Shells and Armor Piercing keep their own rules side by side.
    const both = armoryStats({ heavy: 3, pierce: 5 });
    expect(both.hitDamage).toBe(3);
    expect(both.pierce).toBe(3);
    expect(both.pierceDmg).toBe(1);
  });

  it('the level-5 extras are still said on the card and in the confirm sheet', () => {
    expect(ARMORY.fuse.show(5)).toContain('2 damage');
    expect(ARMORY.fuse.detail?.(5)).toContain('2 damage');
    expect(armoryStats({ fuse: 5 }).hitDamage).toBe(2);
    expect(ARMORY.boilers.show(5)).toContain('Full Steam');
    expect(ARMORY.boilers.detail?.(5)).toContain('Full Steam');
    expect(armoryStats({ boilers: 5 }).steamTime).toBe(2);
    expect(ARMORY.quartermaster.show(5)).toMatch(/4th card/);
    expect(ARMORY.quartermaster.show(5)).toMatch(/free level-up/);
    expect(ARMORY.quartermaster.detail?.(5)).toMatch(/4 cards/);
    expect(armoryStats({ quartermaster: 5 }).draftCards).toBe(4);
    expect(armoryStats({ quartermaster: 5 }).freeLevels).toBe(1);
    expect(ARMORY.lifeboats.show(5)).toContain('+1 life');
    expect(ARMORY.lifeboats.detail?.(5)).toContain('extra life');
    expect(armoryStats({ lifeboats: 5 }).startLives).toBe(1);
    // The lower levels do not claim them.
    expect(ARMORY.fuse.show(4)).not.toContain('damage');
    expect(ARMORY.boilers.show(4)).not.toContain('Full Steam');
    expect(ARMORY.quartermaster.show(4)).not.toMatch(/4th|free/);
    expect(ARMORY.lifeboats.show(4)).not.toContain('+1 life');
  });

  it('the sheet\'s detail is short enough to read at a glance', () => {
    for (const id of ARMORY_ORDER)
      for (let l = 1; l <= ARMORY_MAX; l++) expect(ARMORY[id].detail?.(l).length ?? 0, `${id} ${l}`).toBeLessThanOrEqual(200);
  });
});
