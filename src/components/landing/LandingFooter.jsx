// Footer of the landing and of the legal pages (SPEC 38). A contact that is still pending (null)
// is not shown: never a broken link. The WhatsApp contact shows the number, not the word
// "WhatsApp": the product no longer sends WhatsApp messages (SPEC 26). Since SPEC 49 the owner
// publishes only the email, so the WhatsApp field is null.

import { Link } from 'react-router-dom';
import BrandMark from '../ui/BrandMark.jsx';
import { CONTACT } from './landingContent.js';

const LINK = 'text-sm text-text-secondary no-underline hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export default function LandingFooter({ contact = CONTACT }) {
  const { email, whatsapp } = contact;
  return (
    <footer className="border-t border-border-subtle">
      <div className="mx-auto flex max-w-page-lg flex-col gap-6 px-4 py-10 md:flex-row md:items-start md:justify-between">
        <div>
          <BrandMark textClassName="font-display text-lg font-bold" logoClassName="h-7 w-7" />
          <p className="mt-2 text-sm text-text-secondary">© {new Date().getFullYear()} BookingApp</p>
        </div>

        {(email || whatsapp) && (
          <div>
            <h2 className="mb-2 text-sm font-semibold">Contacto</h2>
            <ul className="space-y-1">
              {email && <li><a href={`mailto:${email}`} className={LINK}>{email}</a></li>}
              {whatsapp && (
                <li>
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={`${LINK} tabular-nums`}>
                    +{whatsapp}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}

        <nav aria-label="Legales">
          <ul className="flex gap-4">
            <li><Link to="/terminos" className={LINK}>Términos</Link></li>
            <li><Link to="/privacidad" className={LINK}>Privacidad</Link></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
