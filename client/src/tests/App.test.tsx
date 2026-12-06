import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { formatInr } from '@/lib/format';

describe('VISTORA Client Foundation', () => {
  it('renders VISTORA homepage heading and confirmed beauty categories', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Everyday Rituals/i);
    expect(screen.getByText('Shop by Category')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Skincare/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: /Perfumes & Fragrances/i })).toBeInTheDocument();
  });

  it('formats INR amounts accurately', () => {
    expect(formatInr(1499)).toBe('₹1,499');
    expect(formatInr(499.5)).toBe('₹499.50');
  });
});
