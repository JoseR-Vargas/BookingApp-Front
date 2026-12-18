import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ScreenImage from './ScreenImage.jsx';
import DeviceFrame from './DeviceFrame.jsx';

const SHOT = { src: '/landing/customer-service', alt: 'Elegir un servicio', width: 390, height: 844 };

describe('ScreenImage (SPEC 39)', () => {
  it('serves the WebP 1x with its 2x in srcset, fixed size, lazy and async', () => {
    render(<ScreenImage {...SHOT} />);
    const image = screen.getByRole('img', { name: 'Elegir un servicio' });
    expect(image).toHaveAttribute('src', '/landing/customer-service.webp');
    expect(image).toHaveAttribute('srcset', '/landing/customer-service.webp 1x, /landing/customer-service@2x.webp 2x');
    expect(image).toHaveAttribute('width', '390');
    expect(image).toHaveAttribute('height', '844');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
  });
});

describe('DeviceFrame (SPEC 39)', () => {
  it('wraps a screen in a phone frame', () => {
    render(<DeviceFrame kind="phone"><ScreenImage {...SHOT} /></DeviceFrame>);
    const frame = screen.getByRole('img', { name: 'Elegir un servicio' }).closest('[data-device]');
    expect(frame).toHaveAttribute('data-device', 'phone');
  });

  it('wraps a screen in a desktop frame with its window bar', () => {
    const { container } = render(
      <DeviceFrame kind="desktop"><ScreenImage {...SHOT} /></DeviceFrame>,
    );
    const frame = container.querySelector('[data-device="desktop"]');
    expect(frame).not.toBeNull();
    // The bar is decoration: a screen reader skips it.
    expect(frame.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});
