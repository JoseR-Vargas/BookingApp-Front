// @vitest-environment node
// SPEC 45: the landing is rendered at build time, where there is no window and no document. Each
// module that reads them answers "no preference / visible" there instead of breaking the render.

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

// Each module is loaded inside its own case, so a module that breaks on load fails only its case.
const load = async (path) => (await import(path)).default;

describe('render without a browser (SPEC 45)', () => {
  it('runs in an environment with neither window nor document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('appConfig loads and answers the local backend', async () => {
    const { APP_CONFIG } = await import('../config/appConfig.js');
    expect(APP_CONFIG.BACKEND_URL).toBe('http://localhost:3000');
    expect(APP_CONFIG.TOAST_DURATION).toBe(3000);
  });

  it('usePrefersReducedMotion answers "no preference"', async () => {
    const usePrefersReducedMotion = await load('../hooks/usePrefersReducedMotion.js');
    const Probe = () => <span>{String(usePrefersReducedMotion())}</span>;
    expect(renderToString(<Probe />)).toBe('<span>false</span>');
  });

  it('useInView answers "in view"', async () => {
    const useInView = await load('../hooks/useInView.js');
    const Probe = () => {
      const [ref, inView] = useInView({ once: true });
      return <span ref={ref}>{String(inView)}</span>;
    };
    expect(renderToString(<Probe />)).toBe('<span>true</span>');
  });

  it('TiltCard renders flat', async () => {
    const TiltCard = await load('../components/landing/TiltCard.jsx');
    const html = renderToString(<TiltCard><p>contenido</p></TiltCard>);
    expect(html).toContain('data-testid="tilt-card"');
    expect(html).toContain('<p>contenido</p>');
  });

  it('FlapBoard renders its rows as a visible tab', async () => {
    const FlapBoard = await load('../components/landing/FlapBoard.jsx');
    const html = renderToString(<FlapBoard pinned={null} />);
    expect(html).toContain('data-board-row');
  });
});
