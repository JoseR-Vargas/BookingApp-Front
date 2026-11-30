// Notice of the free trial (spec 21) at the top of the panel: days left and bookings made, or the blocked
// state with what to do. It renders nothing for a business without a trial.

export default function TrialBanner({ trial, plan = null }) {
  if (!trial) return null;
  // A business that pays is no longer on trial, whatever its old dates say (spec 33).
  if (plan && plan.status !== 'trialing' && plan.status !== 'canceled') return null;

  if (trial.blocked) {
    return (
      <div role="alert" data-testid="trial-banner" className="mb-6 rounded-lg border border-error bg-error/10 p-4 text-sm">
        <strong>Tu prueba gratuita terminó.</strong>{' '}
        Ahora tus clientes ya no ven tu negocio. Puedes seguir viendo tus reservas y tu configuración.
        Elige un plan en Configuración, pestaña Plan, para volver a recibir reservas.
      </div>
    );
  }

  const days = trial.daysLeft === 1 ? '1 día' : `${trial.daysLeft} días`;
  return (
    <div role="status" data-testid="trial-banner" className="mb-6 rounded-lg border border-border bg-accent-muted p-4 text-sm">
      <strong>Prueba gratuita:</strong>{' '}
      te quedan {days}
      {trial.bookingQuota === null ? '.' : ` y ${trial.bookingsMade} de ${trial.bookingQuota} reservas.`}
    </div>
  );
}
