import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BACKEND_ENV } from './env.js';
import { mongosh } from './mongo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const buildRoot = path.resolve(here, '../.build');
const adminCli = path.join(buildRoot, 'back/scripts/admin-cli.js');

/**
 * Creates (or re-creates) an owner account of a business with the backend's own command line
 * (`scripts/admin-cli.ts create`, compiled by start-backend.mjs into e2e/.build): the password is hashed by
 * the backend, never by the suite. An earlier account with the same email in that business is removed first
 * (with its sessions), so the password is always the one given here.
 *
 * The CLI runs like the E2E backend does: the throwaway environment of env.js, no `.env`, outbound
 * connections blocked.
 */
export function createBusinessOwner({ slug, email, name, password }) {
  removeAdminAccount({ slug, email });
  const run = spawnSync(
    process.execPath,
    [
      '--require', path.join(here, 'block-external-net.cjs'),
      adminCli, 'create', '--tenant', slug, '--email', email, '--name', name, '--password', password,
    ],
    { cwd: buildRoot, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, ...BACKEND_ENV } },
  );
  if (run.status !== 0) {
    throw new Error(`admin-cli create failed for ${email} in "${slug}": ${run.stderr || run.stdout}`);
  }
}

/** Removes the account of `email` in the business `slug` (if both exist) and its sessions. */
export function removeAdminAccount({ slug, email }) {
  mongosh(`
    const tenant = db.tenants.findOne({ slug: ${JSON.stringify(slug)} });
    if (tenant) {
      const ids = db.admin_users.find({ tenantId: tenant._id, email: ${JSON.stringify(email)} }).toArray().map((u) => u._id);
      db.admin_sessions.deleteMany({ userId: { $in: ids } });
      db.admin_users.deleteMany({ _id: { $in: ids } });
    }
  `);
}
