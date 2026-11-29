import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mongosh } from './mongo.js';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Creates (or replaces) the owner account of the platform in the throwaway database. There is no
 * public route that creates it, so the suite hashes the password with the same hasher the backend
 * uses (the compiled build the suite already runs) and inserts the account.
 */
export async function createOwnerAccount(email, password) {
  const { ScryptPasswordHasher } = require(path.resolve(here, '../.build/back/auth/infrastructure/crypto/scrypt-password-hasher.js'));
  const passwordHash = await new ScryptPasswordHasher().hash(password);
  mongosh(`db.owner_users.deleteMany({ email: ${JSON.stringify(email)} })`);
  mongosh(`db.owner_users.insertOne({ email: ${JSON.stringify(email)}, passwordHash: ${JSON.stringify(passwordHash)}, createdAt: new Date() })`);
}

/** Removes the owner account and its sessions. */
export function removeOwnerAccount(email) {
  mongosh(`db.owner_users.deleteMany({ email: ${JSON.stringify(email)} }); db.owner_sessions.deleteMany({})`);
}
