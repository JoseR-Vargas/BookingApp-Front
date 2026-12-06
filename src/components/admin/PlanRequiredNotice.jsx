// Notice of a business that must choose its plan to open (spec 35): it was born with the free trial of
// Mercado Pago, which asks for a card, and until the subscription is confirmed its clients do not see it. It
// renders nothing once the business has a plan.

import { Link } from 'react-router-dom';
import { useTenantPath } from '../../tenancy/tenant-context.jsx';

export default function PlanRequiredNotice({ required }) {
  const tenantLink = useTenantPath();
  if (!required) return null;
  return (
    <div role="alert" data-testid="plan-required-notice" className="mb-6 rounded-lg border border-error bg-error/10 p-4 text-sm">
      <p className="mb-3">
        <strong>Falta activar tu prueba.</strong>{' '}
        Hasta entonces tus clientes todavía no ven tu negocio.
        Si ya autorizaste tu tarjeta en Mercado Pago, estamos esperando su confirmación. Si no, elige tu plan.
        No se cobra nada durante 21 días y puedes cancelar antes.
      </p>
      <Link to={tenantLink('/admin/config?tab=plan')} className="font-semibold text-accent underline">Ver mi plan</Link>
    </div>
  );
}
