import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DataTable, EmptyState, StatCard, StatusBadge } from '@/components/admin/AdminUI';
import { AdminAuthProvider } from '@/contexts/AdminAuthContext';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { ProtectedAdminRoute } from '@/routes/ProtectedAdminRoute';
import {
  buildStoragePath,
  formatInr,
  isValidGstin,
  isValidPincode,
  normalizePgError,
  slugify,
} from '@/utils/adminHelpers';

describe('VISTORA Admin Utilities', () => {
  it('generates clean URL slugs and storage paths', () => {
    expect(slugify("Women's Fragrances & Mists!")).toBe('womens-fragrances-mists');
    const storagePath = buildStoragePath('products/123', 'Rose Serum 30ml.png');
    expect(storagePath).toMatch(/^products\/123\/\d+-[a-z0-9]+-rose-serum-30ml\.png$/);
  });

  it('validates Indian GSTIN and 6-digit pincode formats', () => {
    expect(isValidGstin('')).toBe(true);
    expect(isValidGstin('27ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstin('INVALID')).toBe(false);

    expect(isValidPincode('400001')).toBe(true);
    expect(isValidPincode('40001')).toBe(false);
  });

  it('translates PostgreSQL error codes into helpful messages', () => {
    expect(normalizePgError({ code: '23505', message: 'duplicate key' })).toMatch(/already exists/i);
    expect(normalizePgError({ code: '23503', message: 'foreign key' })).toMatch(/referenced/i);
    expect(normalizePgError({ code: '42501', message: 'RLS violation' })).toMatch(/Permission denied/i);
    expect(normalizePgError({ code: 'PGRST301', message: 'JWT expired' })).toMatch(/expired/i);
  });

  it('formats INR currency cleanly', () => {
    expect(formatInr(0)).toBe('₹0');
    expect(formatInr(1299)).toBe('₹1,299');
  });
});

describe('VISTORA Admin UI & Auth Screens', () => {
  it('renders StatCard, StatusBadge, and DataTable empty state without fabricated rows', () => {
    render(
      <div>
        <StatCard label="Total Orders" value="0" hint="No orders recorded yet" />
        <StatusBadge label="Active" tone="success" />
        <DataTable
          columns={[{ key: 'name', header: 'Name' }]}
          rows={[]}
          emptyState={<EmptyState title="No products yet" description="Empty database state." />}
        />
      </div>
    );

    expect(screen.getByText('Total Orders')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('No products yet')).toBeInTheDocument();
  });

  it('renders AdminLoginPage and toggles to password reset mode', async () => {
    render(
      <MemoryRouter>
        <AdminAuthProvider>
          <AdminLoginPage />
        </AdminAuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: /Sign In to Admin Panel/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));
    expect(
      await screen.findByRole('heading', { name: /Reset Admin Password/i })
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated access on ProtectedAdminRoute to /admin/login', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/categories']}>
        <AdminAuthProvider>
          <Routes>
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin/categories"
              element={
                <ProtectedAdminRoute resource="categories">
                  <div>Protected Categories Content</div>
                </ProtectedAdminRoute>
              }
            />
          </Routes>
        </AdminAuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: /Sign In to Admin Panel/i })
    ).toBeInTheDocument();
    expect(screen.queryByText('Protected Categories Content')).not.toBeInTheDocument();
  });
});
