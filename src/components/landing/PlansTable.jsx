// The plans compared side by side (SPEC 39): one column per plan, one row per limit, the trial button
// under each column. A fixed layout keeps both plans readable on a 375 px phone without scrolling
// sideways. The yes/no cells are an icon plus a text for screen readers ("Incluido" / "No incluido").

import Button from '../ui/Button.jsx';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const ROWS = [
  { label: 'Profesionales', value: (limits) => plural(limits.professionals, 'profesional', 'profesionales') },
  { label: 'Locales', value: (limits) => plural(limits.locations, 'local', 'locales') },
  { label: 'Reservas al mes', value: (limits) => `${limits.bookingsPerMonth} reservas al mes` },
  { label: 'Página pública', included: (limits) => limits.publicPage },
  { label: 'Recordatorios', included: (limits) => limits.reminders },
];

function Included({ yes }) {
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 20 20" className={`mx-auto h-5 w-5 ${yes ? 'text-accent' : 'text-text-muted'}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {yes ? <path d="M4 10.5l4 4 8-9" /> : <path d="M5 5l10 10M15 5L5 15" />}
      </svg>
      <span className="sr-only">{yes ? 'Incluido' : 'No incluido'}</span>
    </>
  );
}

const CELL = 'border-b border-border-subtle px-2 py-3 text-center text-sm sm:px-4';

/** `priceOf(id)` answers the text of the price after the trial. The featured plan is Pro. */
export default function PlansTable({ plans, priceOf, trialDays }) {
  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">Comparación de planes</caption>
      <colgroup>
        <col className="w-[30%] sm:w-1/3" />
        {plans.map((plan) => <col key={plan.id} />)}
      </colgroup>
      <thead>
        <tr>
          <td />
          {plans.map((plan) => {
            const featured = plan.id === 'pro';
            return (
              <th key={plan.id} scope="col" className="px-1 align-bottom font-normal sm:px-2">
                <div className={`rounded-xl p-3 text-left sm:p-5 ${featured ? 'bg-(--landing-feature) text-primary-foreground shadow-accent' : 'border border-border bg-bg-secondary'}`}>
                  {featured && (
                    <span className="mb-2 inline-block rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-bg-primary">
                      El más elegido
                    </span>
                  )}
                  <h3 className={`mb-1 font-display text-lg font-bold sm:text-xl ${featured ? 'text-primary-foreground' : ''}`}>{plan.name}</h3>
                  <p className={`mb-1 text-xs sm:text-sm ${featured ? 'opacity-90' : 'text-text-secondary'}`}>{trialDays} días gratis, después</p>
                  <p className={`text-base font-bold sm:text-2xl ${featured ? 'text-primary-foreground' : 'text-text-primary'}`}>{priceOf(plan.id)}</p>
                </div>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr key={row.label}>
            <th scope="row" className={`${CELL} text-left font-medium`}>{row.label}</th>
            {plans.map((plan) => (
              <td key={plan.id} className={`${CELL} text-text-secondary`}>
                {row.included ? <Included yes={row.included(plan.limits)} /> : row.value(plan.limits)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td />
          {plans.map((plan) => (
            <td key={plan.id} className="px-1 pt-5 sm:px-2">
              <Button
                href={`/empezar?plan=${plan.id}`}
                size="sm"
                className="w-full"
                aria-label={`Probar ${plan.name} ${trialDays} días gratis`}
              >
                Probar {trialDays} días gratis
              </Button>
            </td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}
