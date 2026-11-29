// The dashboard of the owner of the platform (spec 27): its own layout, apart from the panel of any
// business, with the list of businesses inside.

import { useNavigate } from 'react-router-dom';
import BrandMark from '../../components/ui/BrandMark.jsx';
import Button from '../../components/ui/Button.jsx';
import OwnerBusinesses from '../../components/owner/OwnerBusinesses.jsx';
import RequireOwner from '../../components/owner/RequireOwner.jsx';
import { ownerService } from '../../services/ownerService.js';
import { toast } from '../../ui/toast.js';

function Dashboard({ owner }) {
  const navigate = useNavigate();
  const leave = async () => {
    try {
      await ownerService.logout();
    } catch (error) {
      toast.error(error.message);
      return;
    }
    navigate('/owner', { replace: true });
  };

  return (
    <div className="min-h-screen-dvh bg-bg-primary">
      <header className="flex items-center justify-between border-b border-border bg-bg-secondary px-6 py-3">
        <div className="flex items-center gap-3">
          <BrandMark logoClassName="h-[1.4em] w-[1.4em]" />
          <span className="font-semibold">Panel del dueño</span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span data-testid="owner-email" className="text-text-secondary">{owner.email}</span>
          <Button variant="secondary" size="sm" onClick={leave}>Cerrar sesión</Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="mb-6 font-display text-2xl font-bold">Negocios de la plataforma</h1>
        <OwnerBusinesses />
      </main>
    </div>
  );
}

export default function OwnerBusinessesPage() {
  return (
    <RequireOwner>
      {(owner) => <Dashboard owner={owner} />}
    </RequireOwner>
  );
}
