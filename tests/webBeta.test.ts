// The web beta's build plugins (deploy/web-beta/plugin.ts): the rollout
// setting and the source rewrites that cut dev code out of its bundle.
import { describe, expect, it } from 'vitest';
import { betaRollout, foldFields, foldText, stripMethods } from '../deploy/web-beta/plugin';

describe('web beta build', () => {
  it('reads BETA_ROLLOUT', () => {
    expect(betaRollout(undefined)).toEqual([2]);
    expect(betaRollout('none')).toEqual([]);
    expect(betaRollout('3, 2')).toEqual([2, 3]);
    expect(() => betaRollout('1')).toThrow();
    expect(() => betaRollout('x')).toThrow();
  });

  it('empties named methods, swaps bodies and drops test hooks', () => {
    const src = `class App {
  private a(): number { return 1; }
  private b(x: number): void { console.log(x); }
  private c(): void { (window as any).__v3 = { a: 1 }; this.a(); }
}`;
    const { code, missing } = stripMethods(src, ['a', 'nope'], 'x.ts', { b: '{ return; }' }, ['__v3']);
    expect(code).toContain('private a(): number { return undefined as never; }');
    expect(code).toContain('private b(x: number): void { return; }');
    expect(code).not.toContain('__v3');
    expect(code).toContain('this.a();');
    expect(missing).toEqual(['nope']);
  });

  it('folds field reads, not writes', () => {
    const src = 'if (this.dev) x(); this.dev = on; this.devSettings.a; y(this.dev || z); this.dev ||= q;';
    const { code, missing } = foldFields(src, { dev: 'false', gone: 'null' });
    expect(code).toBe('if ((false)) x(); this.dev = on; this.devSettings.a; y((false) || z); this.dev ||= q;');
    expect(missing).toEqual(['gone']);
  });

  it('folds text and reports patterns that no longer match', () => {
    const { code, missing } = foldText('a(this.toolsOn()); campaignToolsOn(); x.campaignToolsOn();', [
      [/this\.toolsOn\(\)/g, '(false)'],
      [/(?<![.\w$])campaignToolsOn\(\)/g, '(false)'],
      [/nothing/g, ''],
    ]);
    expect(code).toBe('a((false)); (false); x.campaignToolsOn();');
    expect(missing).toEqual(['/nothing/g']);
  });
});
