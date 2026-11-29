import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import Spinner from '../ui/Spinner.jsx';
import { ownerService } from '../../services/ownerService.js';

/**
 * Route guard of the dashboard of the owner (spec 27). The session cookie is HttpOnly, so the page
 * cannot read it: it asks the backend who the owner is. Without a live session the visitor goes to
 * the login of the owner; the children receive the owner.
 */
export default function RequireOwner({ children }) {
  const [state, setState] = useState({ status: 'checking', owner: null });

  useEffect(() => {
    let alive = true;
    ownerService.current()
      .then((owner) => { if (alive) setState({ status: owner ? 'ok' : 'denied', owner }); })
      .catch(() => { if (alive) setState({ status: 'denied', owner: null }); });
    return () => { alive = false; };
  }, []);

  if (state.status === 'checking') {
    return (
      <div className="flex min-h-screen-dvh items-center justify-center text-text-secondary">
        <Spinner />
      </div>
    );
  }
  if (state.status === 'denied') return <Navigate to="/owner" replace />;
  return typeof children === 'function' ? children(state.owner) : children;
}
