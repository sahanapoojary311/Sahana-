import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ProductCard } from '@/components/storefront/ProductCard';
import { StorefrontProvider } from '@/contexts/StorefrontContext';
import { CustomerAuthPage } from '@/pages/storefront/CustomerAuthPage';
import { OrderTrackingPage } from '@/pages/storefront/OrderTrackingPage';
import { SkinQuizPage } from '@/pages/storefront/SkinQuizPage';

function renderWithProviders(ui) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <StorefrontProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </StorefrontProvider>
    </QueryClientProvider>
  );
}

describe('VISTORA Storefront Pages & Components', () => {
  it('renders ProductCard with INR pricing, brand eyebrow, and wishlist control', () => {
    const mockProduct = {
      id: 'prod-1',
      name: 'Rosewater Hydrating Serum',
      slug: 'rosewater-hydrating-serum',
      mrp: 1200,
      selling_price: 999,
      discount_percent: 16.75,
      has_variants: false,
      is_new_arrival: true,
      totalStock: 12,
      brand: { id: 'b-1', name: 'Aurelia Botanics', slug: 'aurelia-botanics' },
      images: [],
      variants: [],
    };

    renderWithProviders(<ProductCard product={mockProduct} />);

    expect(screen.getByText('Aurelia Botanics')).toBeInTheDocument();
    expect(screen.getByText('Rosewater Hydrating Serum')).toBeInTheDocument();
    expect(screen.getByText('₹999')).toBeInTheDocument();
    expect(screen.getByText('₹1,200')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Save Rosewater Hydrating Serum to wishlist/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add to Bag/i })).toBeEnabled();
  });

  it('toggles CustomerAuthPage between sign-in, register, and password reset', () => {
    renderWithProviders(<CustomerAuthPage initialMode="login" />);

    expect(screen.getByRole('heading', { name: /Sign In to VISTORA/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create an account/i }));
    expect(screen.getByRole('heading', { name: /Create Your Account/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back to Sign In/i }));
    fireEvent.click(screen.getByRole('button', { name: /Forgot your password/i }));
    expect(screen.getByRole('heading', { name: /Reset Password/i })).toBeInTheDocument();
  });

  it('renders SkinQuizPage questions and non-medical beauty disclaimer', () => {
    renderWithProviders(<SkinQuizPage />);

    expect(screen.getByRole('heading', { name: /Skin-Type Finder Quiz/i })).toBeInTheDocument();
    expect(screen.getByText(/not medical or dermatological diagnosis/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Reveal My Skin Profile & Recommendations/i })
    ).toBeInTheDocument();
  });

  it('validates empty lookup fields in OrderTrackingPage', () => {
    renderWithProviders(<OrderTrackingPage />);

    fireEvent.click(screen.getByRole('button', { name: /Track Order/i }));
    expect(screen.getByText(/Enter both your Order Number and Email or Phone/i)).toBeInTheDocument();
  });
});
