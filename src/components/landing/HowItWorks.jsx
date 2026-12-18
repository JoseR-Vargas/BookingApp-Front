// "Cómo funciona" (SPEC 39): the real screens of the product, as the client and as the owner, behind
// two tabs. The header link "Cómo funciona" lands here. Tabs follow the WAI-ARIA pattern: one tab in
// the tab order, the arrow keys move and select (automatic activation), and they wrap around.

import { useId, useRef, useState } from 'react';
import DeviceFrame from './DeviceFrame.jsx';
import ScreenImage from './ScreenImage.jsx';
import { SCREENS } from './landingContent.js';

const VIEWS = [
  { id: 'customer', label: 'Tu cliente', device: 'phone', intro: 'Elige el servicio, la fecha y la hora, y recibe la confirmación.' },
  { id: 'owner', label: 'Vos', device: 'desktop', intro: 'Ves las reservas del día y la lista completa en tu panel.' },
];

const TAB = 'rounded-md px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export default function HowItWorks() {
  const [active, setActive] = useState(0);
  const tabs = useRef([]);
  const baseId = useId();
  const tabId = (index) => `${baseId}-tab-${index}`;
  const panelId = (index) => `${baseId}-panel-${index}`;

  const select = (index) => {
    const next = (index + VIEWS.length) % VIEWS.length;
    setActive(next);
    tabs.current[next]?.focus();
  };

  const onKeyDown = (event) => {
    const moves = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: VIEWS.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(moves[event.key]);
  };

  const view = VIEWS[active];
  const screens = SCREENS[view.id];

  return (
    <section id="como-funciona" aria-label="Cómo funciona" className="mx-auto max-w-page-lg scroll-mt-24 px-4 py-12">
      <h2 className="mb-2 font-display text-2xl font-bold">Cómo funciona</h2>
      <p className="mb-6 max-w-2xl text-text-secondary">Así se ve BookingApp de verdad, del lado de tu cliente y del tuyo.</p>

      <div role="tablist" aria-label="Vista" className="mb-6 inline-flex gap-1 rounded-lg border border-border bg-bg-secondary p-1">
        {VIEWS.map((item, index) => {
          const selected = index === active;
          return (
            <button
              key={item.id}
              ref={(node) => { tabs.current[index] = node; }}
              type="button"
              role="tab"
              id={tabId(index)}
              aria-selected={selected}
              aria-controls={panelId(index)}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={onKeyDown}
              className={`${TAB} ${selected ? 'bg-(--landing-feature) text-primary-foreground' : 'text-text-primary hover:text-accent'}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={panelId(active)} aria-labelledby={tabId(active)} tabIndex={0} className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
        <p className="mb-6 text-sm text-text-secondary">{view.intro}</p>
        <ol className={view.device === 'phone' ? 'grid grid-cols-1 justify-items-center gap-8 sm:grid-cols-3' : 'grid grid-cols-1 gap-8 lg:grid-cols-2'}>
          {screens.map((screen) => (
            <li key={screen.src} className="flex w-full flex-col items-center gap-3">
              <DeviceFrame kind={view.device}>
                <ScreenImage {...screen} />
              </DeviceFrame>
              <span className="text-sm font-medium">{screen.alt}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
