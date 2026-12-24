// Writes the meta of a page into document.head (SPEC 45): title, description, robots, canonical,
// Open Graph and a JSON-LD block. A value that is not given (undefined) leaves its tag alone; null
// takes the tag out of the head and puts it back on cleanup. Like
// useAppManifest, a missing tag is created and removed again on cleanup; a tag that already was
// there (index.html, a prerendered page) gets its previous value back.

import { useEffect } from 'react';

/** A tag found by `selector`, created from `tag` + `attributes`, whose value lives in `valueAttribute` (or its text). */
const tagSpec = (field, selector, tag, attributes, valueAttribute = null) => ({ field, selector, tag, attributes, valueAttribute });

const metaTag = (field, attribute, key) => tagSpec(field, `meta[${attribute}="${key}"]`, 'meta', { [attribute]: key }, 'content');

const TAGS = [
  tagSpec('title', 'title', 'title', {}),
  metaTag('description', 'name', 'description'),
  metaTag('robots', 'name', 'robots'),
  tagSpec('canonical', 'link[rel="canonical"]', 'link', { rel: 'canonical' }, 'href'),
  metaTag('title', 'property', 'og:title'),
  metaTag('description', 'property', 'og:description'),
  metaTag('canonical', 'property', 'og:url'),
  metaTag('image', 'property', 'og:image'),
  tagSpec('jsonLd', 'script[type="application/ld+json"][data-page-ld]', 'script', { type: 'application/ld+json', 'data-page-ld': '' }),
];

const readValue = (element, spec) => (spec.valueAttribute ? element.getAttribute(spec.valueAttribute) : element.textContent);

function writeValue(element, spec, value) {
  if (!spec.valueAttribute) element.textContent = value ?? '';
  else if (value === null) element.removeAttribute(spec.valueAttribute);
  else element.setAttribute(spec.valueAttribute, value);
}

const serialize = (spec, value) => (spec.field === 'jsonLd' ? JSON.stringify(value) : String(value));

/** Applies `pageMeta` to `head` and returns the function that undoes it. */
export function applyPageMeta(head, pageMeta) {
  const undo = [];
  TAGS.forEach((spec) => {
    const value = pageMeta[spec.field];
    if (value === undefined) return;
    let element = head.querySelector(spec.selector);
    if (value === null) {
      if (!element) return;
      const removed = element;
      const next = removed.nextSibling;
      removed.remove();
      undo.push(() => head.insertBefore(removed, next && next.parentNode === head ? next : null));
      return;
    }
    if (element) {
      const previous = readValue(element, spec);
      const existing = element;
      undo.push(() => writeValue(existing, spec, previous));
    } else {
      element = document.createElement(spec.tag);
      Object.entries(spec.attributes).forEach(([name, attributeValue]) => element.setAttribute(name, attributeValue));
      head.appendChild(element);
      const created = element;
      undo.push(() => created.remove());
    }
    writeValue(element, spec, serialize(spec, value));
  });
  return () => undo.reverse().forEach((step) => step());
}

/** `pageMeta`: `{ title?, description?, canonical?, robots?, image?, jsonLd? }`, or null to write nothing. */
export default function usePageMeta(pageMeta) {
  // The effect follows the content of the meta, not the identity of the object.
  const key = pageMeta ? JSON.stringify(pageMeta) : null;
  useEffect(() => {
    if (!key) return undefined;
    return applyPageMeta(document.head, JSON.parse(key));
  }, [key]);
}
