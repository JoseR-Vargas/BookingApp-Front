import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PlanRequiredNotice from './PlanRequiredNotice.jsx';

const renderNotice = (props) => render(<MemoryRouter><PlanRequiredNotice {...props} /></MemoryRouter>);

describe('PlanRequiredNotice (spec 35)', () => {
  it('renders nothing when the business does not need to choose a plan', () => {
    const { container } = renderNotice({ required: false });
    expect(container).toBeEmptyDOMElement();
  });

  it('says the clients cannot see the business until a plan is chosen, and links to the plan tab', () => {
    renderNotice({ required: true });
    expect(screen.getByRole('alert')).toHaveTextContent('Elige tu plan para empezar tu prueba');
    expect(screen.getByRole('alert')).toHaveTextContent('tus clientes todavía no ven tu negocio');
    expect(screen.getByRole('link', { name: 'Elegir mi plan' })).toHaveAttribute('href', '/admin/config?tab=plan');
  });
});
