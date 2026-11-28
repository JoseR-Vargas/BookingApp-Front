/*
 * Browser global that Preline's select plugin looks up on `window` when a list opens at the level of
 * the page (`dropdownScope: "window"`): `FloatingUIDOM`. The plugin does not import it itself, so this
 * module must be evaluated BEFORE `@preline/select` (see src/lib/preline.js, which awaits it first).
 */
import * as FloatingUIDOM from '@floating-ui/dom';

window.FloatingUIDOM = FloatingUIDOM;
