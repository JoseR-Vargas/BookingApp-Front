import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { BrandingContext } from '../../state/brandingState.jsx';
import ClientFormStep from './ClientFormStep.jsx';

const renderStep = () => render(<ClientFormStep formRef={createRef()} validated={false} />);

describe('ClientFormStep', () => {
  it('keeps the required fields and the optional notes (previous behaviour)', () => {
    renderStep();

    expect(screen.getByLabelText('Nombre completo')).toBeRequired();
    expect(screen.getByLabelText('Dirección de email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Dirección de email')).toBeRequired();
    expect(screen.getByLabelText('Número de teléfono')).toBeRequired();
    expect(screen.getByLabelText('Notas adicionales')).not.toBeRequired();
  });

  it.each([
    ['AR', '+54 9 11 2345 6789'],
    ['UY', '+598 98 114 696'],
    [null, '+598 98 114 696'],
    ['BR', '+598 98 114 696'],
  ])('shows the phone example of the country %s (spec 60)', (country, example) => {
    render(
      <BrandingContext.Provider value={{ country }}>
        <ClientFormStep formRef={createRef()} validated={false} />
      </BrandingContext.Provider>,
    );
    expect(screen.getByLabelText('Número de teléfono')).toHaveAttribute('placeholder', example);
  });

  it.each([
    ['Nombre completo', '80'],
    ['Dirección de email', '254'],
    ['Número de teléfono', '30'],
    ['Notas adicionales', '500'],
  ])('caps %s at %s characters, like the backend (spec 42)', (label, max) => {
    renderStep();
    expect(screen.getByLabelText(label)).toHaveAttribute('maxLength', max);
  });
});
