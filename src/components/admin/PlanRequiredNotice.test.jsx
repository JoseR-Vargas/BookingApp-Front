import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import PlanRequiredNotice from './PlanRequiredNotice.jsx';

const renderNotice = (props) => render(<MemoryRouter><PlanRequiredNotice {...props} /></MemoryRouter>);

describe('PlanRequiredNotice (spec 35)', () => {
  it('renders nothing when the business does not need to choose a plan', () => {
    const { container } = renderNotice({ required: false });
    expect(container).toBeEmptyDOMElement();
  });

  it('says the clients cannot see the business until a plan is chosen, and links to the plan tab', () => {
    renderNotice({ required: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Falta activar tu prueba');
    expect(screen.getByRole('alert')).toHaveTextContent('tus clientes todavía no ven tu negocio');
    expect(screen.getByRole('link', { name: 'Ver mi plan' })).toHaveAttribute('href', '/admin/config?tab=plan');
  });

  it('says what to do if the card was already authorized, and what if it was not', () => {
    renderNotice({ required: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Si ya autorizaste tu tarjeta en Mercado Pago, estamos esperando su confirmación');
    expect(screen.getByRole('alert')).toHaveTextContent('Si no, elige tu plan');
    expect(screen.getByRole('alert')).toHaveTextContent('No se cobra nada durante 21 días y puedes cancelar antes');
  });

  it('asks the plan tab to open, so the link works when the owner is already in the configuration', async () => {
    const opened = vi.fn();
    window.addEventListener('bookingapp:open-plan', opened);
    renderNotice({ required: true });
    await userEvent.click(screen.getByRole('link', { name: 'Ver mi plan' }));
    window.removeEventListener('bookingapp:open-plan', opened);
    expect(opened).toHaveBeenCalledTimes(1);
  });
});
