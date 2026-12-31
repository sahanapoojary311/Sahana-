import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InvoiceModal } from '@/components/storefront/InvoiceModal';
import { ProductCard } from '@/components/storefront/ProductCard';
import { StorefrontProvider } from '@/contexts/StorefrontContext';
import { clientEnv, getCanonicalAppUrl } from '@/lib/env';
import * as supabaseLib from '@/lib/supabase';
import { AccountPage } from '@/pages/storefront/AccountPage';
import { CheckoutPage } from '@/pages/storefront/CheckoutPage';
import { CustomerAuthPage } from '@/pages/storefront/CustomerAuthPage';
import { OrderTrackingPage } from '@/pages/storefront/OrderTrackingPage';
import { SkinQuizPage } from '@/pages/storefront/SkinQuizPage';
import * as storefrontService from '@/services/storefrontService';

afterEach(() => {
  cleanup();
});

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

  it('resolves canonical app URL cleanly from VITE_APP_URL or browser origin', () => {
    const previous = clientEnv.appUrl;
    try {
      clientEnv.appUrl = 'https://vistora-beauty.vercel.app/';
      expect(getCanonicalAppUrl()).toBe('https://vistora-beauty.vercel.app');

      clientEnv.appUrl = '';
      expect(getCanonicalAppUrl()).toBe(window.location.origin);
    } finally {
      clientEnv.appUrl = previous;
    }
  });

  it('renders GST Tax Invoice modal with CGST/SGST and HSN summary', () => {
    const mockInvoice = {
      invoice_number: 'VIS/2026-27/0001',
      issued_at: '2026-12-07T09:00:00Z',
      seller_legal_name: 'VISTORA Beauty Pvt Ltd',
      seller_gstin: '27ABCDE1234F1Z5',
      buyer_name: 'Ananya Sharma',
      buyer_state: 'Maharashtra',
      subtotal: 1180,
      discount_amount: 0,
      shipping_charge: 0,
      taxable_amount: 1000,
      total_tax: 180,
      final_amount: 1180,
      order: { order_number: 'VIS-2026-0001', razorpay_payment_id: 'pay_test123' },
      billing_address_snapshot: { recipient_name: 'Ananya Sharma', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
      delivery_address_snapshot: { recipient_name: 'Ananya Sharma', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
      items: [
        {
          id: 'ii-1',
          product_name_snapshot: 'Rosewater Hydrating Serum',
          sku_snapshot: 'VST-SER-01',
          hsn_code_snapshot: '33049990',
          quantity: 1,
          taxable_value: 1000,
          applied_tax_rate: 18,
          cgst_amount: 90,
          sgst_amount: 90,
          igst_amount: 0,
          line_total: 1180,
        },
      ],
      tax_breakdowns: [
        {
          id: 'tb-1',
          hsn_code: '33049990',
          applied_tax_rate: 18,
          taxable_amount: 1000,
          cgst_amount: 90,
          sgst_amount: 90,
          igst_amount: 0,
        },
      ],
    };

    render(<InvoiceModal invoice={mockInvoice} onClose={() => {}} />);

    expect(screen.getByRole('dialog', { name: /Tax Invoice VIS\/2026-27\/0001/i })).toBeInTheDocument();
    expect(screen.getByText(/GSTIN: 27ABCDE1234F1Z5/i)).toBeInTheDocument();
    expect(screen.getAllByText('33049990').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Grand Total (INR)')).toBeInTheDocument();
    expect(screen.getByText('Download Invoice')).toBeInTheDocument();
    expect(screen.getByText('Print / Save PDF')).toBeInTheDocument();
  });

  it('shows both Online Razorpay and Offline COD payment options in CheckoutPage', async () => {
    window.localStorage.setItem(
      'vistora_guest_cart_v1',
      JSON.stringify([{ product_id: 'prod-1', variant_id: null, quantity: 1 }])
    );

    const prodSpy = vi.spyOn(storefrontService, 'fetchProductsByIds').mockResolvedValue([
      {
        id: 'prod-1',
        name: 'Rose Gold 8-Piece Essential Makeup Brush Set',
        selling_price: 999,
      },
    ]);

    const calcSpy = vi.spyOn(storefrontService, 'calculateCheckoutSummary').mockResolvedValue({
      items: [
        {
          product_id: 'prod-1',
          variant_id: null,
          product_name: 'Rose Gold 8-Piece Essential Makeup Brush Set',
          quantity: 1,
          line_total: 999,
        },
      ],
      subtotal: 999,
      discount_amount: 0,
      shipping_charge: 0,
      taxable_amount: 846.61,
      cgst_amount: 76.19,
      sgst_amount: 76.2,
      igst_amount: 0,
      final_amount: 999,
      is_intra_state: true,
      prices_include_gst: true,
      cod_enabled: true,
      serviceable: true,
    });

    try {
      renderWithProviders(<CheckoutPage />);

      expect(await screen.findByText(/Online Payment via Razorpay/i)).toBeInTheDocument();
      expect(screen.getByText(/Offline Payment — Cash on Delivery \(COD\)/i)).toBeInTheDocument();

      // Default is Online Razorpay
      expect(
        await screen.findByRole('button', { name: /Pay ₹999 Online via Razorpay/i })
      ).toBeInTheDocument();

      // Switch to Offline COD
      const codRadio = screen.getByRole('radio', { name: /Offline Payment/i });
      fireEvent.click(codRadio);

      expect(
        screen.getByRole('button', { name: /Place Offline Order \(Cash on Delivery\)/i })
      ).toBeInTheDocument();
    } finally {
      window.localStorage.removeItem('vistora_guest_cart_v1');
      prodSpy.mockRestore();
      calcSpy.mockRestore();
    }
  });

  function setupCheckoutMocks(overrides = {}) {
    window.localStorage.setItem(
      'vistora_guest_cart_v1',
      JSON.stringify([{ product_id: 'prod-1', variant_id: null, quantity: 1 }])
    );

    const prodSpy = vi.spyOn(storefrontService, 'fetchProductsByIds').mockResolvedValue([
      {
        id: 'prod-1',
        name: 'Rose Gold 8-Piece Essential Makeup Brush Set',
        selling_price: 999,
      },
    ]);

    const calcSpy = vi.spyOn(storefrontService, 'calculateCheckoutSummary').mockResolvedValue({
      items: [
        {
          product_id: 'prod-1',
          variant_id: null,
          product_name: 'Rose Gold 8-Piece Essential Makeup Brush Set',
          quantity: 1,
          line_total: 999,
        },
      ],
      subtotal: 999,
      discount_amount: 0,
      shipping_charge: 0,
      taxable_amount: 846.61,
      cgst_amount: 76.19,
      sgst_amount: 76.2,
      igst_amount: 0,
      final_amount: 999,
      is_intra_state: true,
      prices_include_gst: true,
      cod_enabled: true,
      serviceable: true,
    });

    const placeSpy = vi.spyOn(storefrontService, 'placeCustomerOrder').mockImplementation(
      async ({ paymentMethod }) => ({
        order_id: 'ord-uuid-1',
        order_number: 'VIS-2026-0099',
        final_amount: 999,
        payment_status: 'pending',
        order_status: 'placed',
        payment_method: paymentMethod,
      })
    );
    const createRzpSpy = vi.spyOn(storefrontService, 'createRazorpayOrder').mockResolvedValue({
      key_id: 'rzp_test_12345',
      razorpay_order_id: 'order_rzp_123',
      amount_paise: 99900,
      currency: 'INR',
      order_id: 'ord-uuid-1',
      order_number: 'VIS-2026-0099',
      store_name: 'VISTORA',
      prefill: { name: 'Ananya', email: 'ananya@example.com', contact: '9876543210' },
      ...(overrides.createRzp || {}),
    });
    const verifySpy = vi.spyOn(storefrontService, 'verifyRazorpayPayment').mockResolvedValue({
      already_paid: false,
      order_id: 'ord-uuid-1',
      order_number: 'VIS-2026-0099',
      payment_status: 'paid',
      order_status: 'confirmed',
      razorpay_payment_id: 'pay_rzp_ok_123',
      invoice_number: 'VIS-26-27-00001',
    });
    const failSpy = vi.spyOn(storefrontService, 'recordRazorpayFailure').mockResolvedValue({
      already_paid: false,
      payment_status: 'failed',
    });
    const codSpy = vi.spyOn(storefrontService, 'finalizeCodOrder').mockResolvedValue({
      invoice_number: 'VIS-26-27-00002',
      email_sent: false,
    });

    const fillRequiredFields = () => {
      fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
        target: { value: 'ananya@example.com' },
      });
      fireEvent.change(screen.getByLabelText(/Recipient Full Name/i), {
        target: { value: 'Ananya Sharma' },
      });
      fireEvent.change(screen.getByPlaceholderText('10-digit mobile number'), {
        target: { value: '9876543210' },
      });
      fireEvent.change(screen.getByPlaceholderText(/House\/Flat No/i), {
        target: { value: '221B Marine Drive' },
      });
      fireEvent.change(screen.getByLabelText(/^City/i), {
        target: { value: 'Mumbai' },
      });
      fireEvent.change(screen.getByPlaceholderText('6-digit pincode'), {
        target: { value: '400001' },
      });
    };

    const cleanup = () => {
      window.localStorage.removeItem('vistora_guest_cart_v1');
      delete window.Razorpay;
      prodSpy.mockRestore();
      calcSpy.mockRestore();
      placeSpy.mockRestore();
      createRzpSpy.mockRestore();
      verifySpy.mockRestore();
      failSpy.mockRestore();
      codSpy.mockRestore();
    };

    return {
      placeSpy,
      createRzpSpy,
      verifySpy,
      failSpy,
      codSpy,
      fillRequiredFields,
      cleanup,
    };
  }

  it('processes Razorpay online payment success via backend verification and never skips gateway', async () => {
    const ctx = setupCheckoutMocks();
    window.Razorpay = function MockRazorpay(opts) {
      this.on = () => {};
      this.open = () => {
        opts.handler({
          razorpay_order_id: opts.order_id,
          razorpay_payment_id: 'pay_rzp_ok_123',
          razorpay_signature: 'sig_valid',
        });
      };
    };

    try {
      renderWithProviders(<CheckoutPage />);
      const payBtn = await screen.findByRole(
        'button',
        { name: /Pay ₹999 Online via Razorpay/i },
        { timeout: 4000 }
      );
      ctx.fillRequiredFields();
      fireEvent.click(payBtn);

      expect(await screen.findByText(/Payment Verified & Confirmed/i, {}, { timeout: 4000 })).toBeInTheDocument();
      expect(screen.getByText('pay_rzp_ok_123')).toBeInTheDocument();
      expect(ctx.placeSpy).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'online' }));
      expect(ctx.createRzpSpy).toHaveBeenCalledWith('ord-uuid-1', 'ananya@example.com');
      expect(ctx.verifySpy).toHaveBeenCalledTimes(1);
      expect(ctx.codSpy).not.toHaveBeenCalled();
    } finally {
      ctx.cleanup();
    }
  });

  it('handles Razorpay payment failure without confirming order and allows retry', async () => {
    const ctx = setupCheckoutMocks();
    window.Razorpay = function MockRazorpay() {
      const listeners = {};
      this.on = (evt, cb) => {
        listeners[evt] = cb;
      };
      this.open = () => {
        listeners['payment.failed']?.({
          error: {
            code: 'BAD_REQUEST_ERROR',
            description: 'Payment declined by bank',
            metadata: { order_id: 'order_rzp_123', payment_id: 'pay_fail_1' },
          },
        });
      };
    };

    try {
      renderWithProviders(<CheckoutPage />);
      const payBtn = await screen.findByRole(
        'button',
        { name: /Pay ₹999 Online via Razorpay/i },
        { timeout: 4000 }
      );
      ctx.fillRequiredFields();
      fireEvent.click(payBtn);

      expect(await screen.findByText(/Payment declined by bank/i, {}, { timeout: 4000 })).toBeInTheDocument();
      expect(screen.queryByText(/Thank You for Your Order/i)).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Retry Razorpay Payment \(VIS-2026-0099\)/i })
      ).toBeInTheDocument();
      expect(ctx.failSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'failed', razorpayPaymentId: 'pay_fail_1' })
      );
      expect(ctx.codSpy).not.toHaveBeenCalled();
    } finally {
      ctx.cleanup();
    }
  });

  it('handles Razorpay payment modal cancellation safely with retry option', async () => {
    const ctx = setupCheckoutMocks();
    window.Razorpay = function MockRazorpay(opts) {
      this.on = () => {};
      this.open = () => {
        opts.modal.ondismiss();
      };
    };

    try {
      renderWithProviders(<CheckoutPage />);
      const payBtn = await screen.findByRole(
        'button',
        { name: /Pay ₹999 Online via Razorpay/i },
        { timeout: 4000 }
      );
      ctx.fillRequiredFields();
      fireEvent.click(payBtn);

      expect(
        await screen.findByText(/Payment was cancelled for order VIS-2026-0099/i, {}, { timeout: 4000 })
      ).toBeInTheDocument();
      expect(screen.queryByText(/Thank You for Your Order/i)).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Retry Razorpay Payment \(VIS-2026-0099\)/i })
      ).toBeInTheDocument();
      expect(ctx.failSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'cancelled' }));
    } finally {
      ctx.cleanup();
    }
  });

  it('places COD order when Offline COD is selected without calling Razorpay APIs', async () => {
    const ctx = setupCheckoutMocks();

    try {
      renderWithProviders(<CheckoutPage />);
      await screen.findByRole('button', { name: /Pay ₹999 Online via Razorpay/i }, { timeout: 4000 });
      ctx.fillRequiredFields();

      fireEvent.click(screen.getByRole('radio', { name: /Offline Payment/i }));
      fireEvent.click(
        screen.getByRole('button', { name: /Place Offline Order \(Cash on Delivery\)/i })
      );

      expect(await screen.findByText(/COD Order Placed/i, {}, { timeout: 4000 })).toBeInTheDocument();
      expect(ctx.placeSpy).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'cod' }));
      expect(ctx.codSpy).toHaveBeenCalledWith('ord-uuid-1', 'ananya@example.com');
      expect(ctx.createRzpSpy).not.toHaveBeenCalled();
      expect(ctx.verifySpy).not.toHaveBeenCalled();
    } finally {
      ctx.cleanup();
    }
  });

  it('prevents silent COD fallback and shows error when Razorpay backend API fails', async () => {
    const ctx = setupCheckoutMocks();
    ctx.createRzpSpy.mockRejectedValueOnce(new Error('Razorpay API credentials are not configured.'));
    window.Razorpay = function MockRazorpay() {
      this.on = () => {};
      this.open = () => {};
    };

    try {
      renderWithProviders(<CheckoutPage />);
      const payBtn = await screen.findByRole(
        'button',
        { name: /Pay ₹999 Online via Razorpay/i },
        { timeout: 4000 }
      );
      ctx.fillRequiredFields();
      fireEvent.click(payBtn);

      expect(
        await screen.findByText(/Razorpay API credentials are not configured/i, {}, { timeout: 4000 })
      ).toBeInTheDocument();
      expect(screen.queryByText(/Thank You for Your Order/i)).not.toBeInTheDocument();
      expect(ctx.codSpy).not.toHaveBeenCalled();
    } finally {
      ctx.cleanup();
    }
  });

  it('rejects missing or invalid payment method values cleanly', async () => {
    expect(() => storefrontService.normalizeCheckoutPaymentMethod('')).toThrow(
      /Invalid or missing payment method/i
    );
    expect(() => storefrontService.normalizeCheckoutPaymentMethod('bitcoin')).toThrow(
      /Invalid or missing payment method/i
    );
    expect(storefrontService.normalizeCheckoutPaymentMethod('razorpay')).toBe('online');
    expect(storefrontService.normalizeCheckoutPaymentMethod('cod')).toBe('cod');

    await expect(
      storefrontService.placeCustomerOrder({
        items: [{ product_id: 'prod-1', quantity: 1 }],
        billingAddress: {},
        deliveryAddress: {},
        paymentMethod: 'invalid_method',
      })
    ).rejects.toThrow(/Invalid or missing payment method/i);
  });

  it('shows Verify Your Email screen with Resend Verification Email after genuine signup', async () => {
    const signUpMock = vi.fn().mockResolvedValue({
      data: {
        user: { id: 'user-1', email: 'newcustomer@gmail.com', identities: [{ id: 'id-1' }] },
        session: null,
      },
      error: null,
    });
    const resendMock = vi.fn().mockResolvedValue({ data: {}, error: null });

    const spy = vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        signUp: signUpMock,
        resend: resendMock,
      },
    });

    try {
      renderWithProviders(<CustomerAuthPage initialMode="register" />);
      fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Sahana P' } });
      fireEvent.change(screen.getByLabelText(/Email Address/i), {
        target: { value: 'NewCustomer@gmail.com' },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'StrongPass123' } });
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      expect(await screen.findByRole('heading', { name: /Verify Your Email/i })).toBeInTheDocument();
      expect(screen.getByText('newcustomer@gmail.com')).toBeInTheDocument();
      expect(signUpMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'newcustomer@gmail.com',
          options: expect.objectContaining({
            emailRedirectTo: expect.stringMatching(/\/account$/),
          }),
        })
      );

      fireEvent.click(screen.getByRole('button', { name: /Resend Verification Email/i }));
      expect(
        await screen.findByText(/A fresh verification link has been requested for newcustomer@gmail\.com/i)
      ).toBeInTheDocument();
      expect(resendMock).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'signup', email: 'newcustomer@gmail.com' })
      );

      fireEvent.click(screen.getByRole('button', { name: /Back to Sign In/i }));
      expect(screen.getByRole('heading', { name: /Sign In to VISTORA/i })).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });

  it('rejects silent duplicate signup when Supabase returns empty identities array', async () => {
    const signUpMock = vi.fn().mockResolvedValue({
      data: {
        user: { id: 'existing-user', email: 'existing@gmail.com', identities: [] },
        session: null,
      },
      error: null,
    });

    const spy = vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        signUp: signUpMock,
      },
    });

    try {
      renderWithProviders(<CustomerAuthPage initialMode="register" />);
      fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Sahana P' } });
      fireEvent.change(screen.getByLabelText(/Email Address/i), {
        target: { value: 'existing@gmail.com' },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'StrongPass123' } });
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      expect(
        await screen.findByText(/An account with this email already exists/i)
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: /Verify Your Email/i })).not.toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });

  it('offers Resend Verification Email when login is blocked due to unconfirmed email and reports rate-limit errors', async () => {
    const signInMock = vi.fn().mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Email not confirmed', code: 'email_not_confirmed' },
    });
    const resendMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'Email rate limit exceeded', code: 'over_email_send_rate_limit' },
    });

    const spy = vi.spyOn(supabaseLib, 'getSupabaseClient').mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        signInWithPassword: signInMock,
        resend: resendMock,
      },
    });

    try {
      renderWithProviders(<CustomerAuthPage initialMode="login" />);
      fireEvent.change(screen.getByLabelText(/Email Address/i), {
        target: { value: 'unverified@gmail.com' },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'StrongPass123' } });
      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

      const resendBtn = await screen.findByRole('button', {
        name: /Resend Verification Email to unverified@gmail\.com/i,
      });
      expect(resendBtn).toBeInTheDocument();

      fireEvent.click(resendBtn);
      expect(await screen.findByText(/Email sending limit reached temporarily/i)).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });

  it('displays callback error notice in AccountPage when email confirmation link is expired', async () => {
    window.history.replaceState(
      {},
      '',
      '/account#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
    );
    try {
      renderWithProviders(<AccountPage />);
      expect(
        await screen.findByText(/Email verification link could not be completed/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Email link is invalid or has expired/i)).toBeInTheDocument();
    } finally {
      window.history.replaceState({}, '', '/');
    }
  });
});
