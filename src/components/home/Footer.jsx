import Container from '../layout/Container.jsx';
import { NAV_LINKS } from '../layout/navLinks.js';
import BrandMark from '../ui/BrandMark.jsx';
import { useHomeTexts } from '../../hooks/useHomeTexts.js';
import Ornament from '../ui/Ornament.jsx';

const SOCIAL_LINKS = [
  { label: 'Facebook', icon: 'fa-facebook-f' },
  { label: 'Instagram', icon: 'fa-instagram' },
];

export default function Footer() {
  const { footerTagline } = useHomeTexts();

  return (
    <footer className="border-t border-border-subtle bg-bg-primary">
      <div className="pt-12 pb-8">
        <Container>
          <Ornament size="footer" />

          <div className="grid items-center gap-6 md:grid-cols-3">
            <div>
              <div className="mb-2 flex items-center">
                <BrandMark textClassName="font-display text-lg font-bold tracking-wide text-text-primary" logoClassName="h-8 w-8" />
              </div>
              <p className="text-sm leading-loose text-text-muted [overflow-wrap:anywhere]">{footerTagline}</p>
            </div>

            <nav
              aria-label="Navegación del pie de página"
              className="flex flex-wrap justify-center gap-6 lte-md:gap-4 lte-sm:flex-col lte-sm:items-center lte-sm:gap-3"
            >
              {NAV_LINKS.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  className="text-xs font-semibold tracking-wider text-text-secondary uppercase transition-colors touch:inline-flex touch:min-h-11 touch:items-center duration-150 ease-[ease] hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {label}
                </a>
              ))}
              <a
                href="/empezar"
                className="text-xs font-semibold tracking-wider text-accent uppercase transition-colors touch:inline-flex touch:min-h-11 touch:items-center duration-150 ease-[ease] hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Empezar
              </a>
            </nav>

            <div className="mb-2 flex justify-end gap-3 lte-md:justify-center">
              {SOCIAL_LINKS.map(({ label, icon }) => (
                <a
                  key={label}
                  href="#"
                  aria-label={label}
                  className="inline-flex size-[38px] touch:size-11 items-center justify-center rounded-full border border-border bg-accent-muted text-[0.85rem] text-accent transition-[color,background-color,border-color,box-shadow,translate] duration-300 ease-[ease] hover:-translate-y-0.5 hover:border-accent hover:bg-accent hover:text-text-inverse hover:shadow-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <i aria-hidden="true" className={`fab ${icon}`} />
                </a>
              ))}
            </div>
          </div>
        </Container>
      </div>

      <div className="border-t border-border-subtle py-4">
        <Container className="text-center">
          <p className="text-xs leading-loose tracking-wide text-text-muted">
            &copy; 2024 BookingApp. Todos los derechos reservados.
          </p>
        </Container>
      </div>
    </footer>
  );
}
