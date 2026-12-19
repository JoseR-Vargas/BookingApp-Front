import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 43: the panel is silent. No production file may bring sound back.
const FORBIDDEN = /AudioContext|webkitAudioContext|new Audio\(|audioService/;

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(js|jsx)$/.test(name) && !/\.test\.jsx?$/.test(name) && path !== join(__dirname, 'no-audio.test.js') ? [path] : [];
  });
}

describe('silent panel', () => {
  it('has no audio code in production sources', () => {
    const offenders = sources(__dirname).filter((file) => FORBIDDEN.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
