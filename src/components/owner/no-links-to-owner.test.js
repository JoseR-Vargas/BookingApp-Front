// The dashboard of the owner is not linked from anywhere in the product (spec 27): the owner types
// its address. Nothing in the source of a business or of the public site may point to it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..');
const ALLOWED = [join('src', 'components', 'owner'), join('src', 'pages', 'owner'), join('src', 'services', 'ownerService')];

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(jsx?|html)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe('no link to the dashboard of the owner', () => {
  it('appears in no file of the public site or of the panel of a business', () => {
    const offenders = sources(SRC)
      .filter((path) => !ALLOWED.some((allowed) => path.includes(allowed)))
      .filter((path) => path.endsWith('App.jsx') === false)
      .filter((path) => /['"`]\/owner/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
