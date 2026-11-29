// ===== SLUG SUGERIDO =====
// The suggested address of a business, derived from its name: lowercase letters, digits and dashes.
// The backend has the last word (reserved and repeated slugs are rejected there).

/**
 * The address as the person types it: same rules as `slugify`, but a dash just typed stays, so
 * "comercio " can become "comercio-2160" instead of "comercio2160".
 */
export function slugifyWhileTyping(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/g, '')
    .slice(0, 40);
}

/** `"Barbería Don Pepe!"` -> `"barberia-don-pepe"`. */
export function slugify(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
}
