import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { getSupabaseClient } from '@/lib/supabase';
import {
  deleteCustomerAddress,
  ensureCustomerProfile,
  fetchCustomerAddresses,
  saveCustomerAddress,
} from '@/services/storefrontService';

const EMPTY_ADDR = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: 'Maharashtra',
  pincode: '',
  is_default_shipping: true,
};

export function AccountPage() {
  const navigate = useNavigate();
  const { user, customerProfile, authLoading, refreshCartAndWishlist, showNotice } = useStorefront();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState(EMPTY_ADDR);
  const [savingAddress, setSavingAddress] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [authCallbackError, setAuthCallbackError] = useState('');
  const [verifiedNotice, setVerifiedNotice] = useState(false);

  useEffect(() => {
    if (authLoading || typeof window === 'undefined') return;

    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new window.URLSearchParams(hashRaw);
    const searchParams = new window.URLSearchParams(window.location.search);

    const cbError =
      hashParams.get('error_description') ||
      searchParams.get('error_description') ||
      hashParams.get('error') ||
      searchParams.get('error');
    const cbType = hashParams.get('type') || searchParams.get('type');

    if (cbError) {
      setAuthCallbackError(cbError.replace(/\+/g, ' '));
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (cbType === 'signup' && user) {
      setVerifiedNotice(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (customerProfile) {
      setFullName(customerProfile.full_name || '');
      setPhone(customerProfile.phone || '');
      fetchCustomerAddresses(customerProfile.id)
        .then(setAddresses)
        .catch(() => {});
    }
  }, [customerProfile]);

  if (authLoading) {
    return (
      <section className="vistora-container py-12">
        <StateNotice kind="loading" title="Checking your account session..." />
      </section>
    );
  }

  if (!user) {
    return (
      <section className="vistora-container py-14 space-y-4">
        {authCallbackError ? (
          <StateNotice
            kind="error"
            title="Email verification link could not be completed"
            description={authCallbackError}
            action={
              <Link to="/login">
                <Button variant="primary" size="sm">
                  Go to Sign In / Resend Link
                </Button>
              </Link>
            }
          />
        ) : null}
        <StateNotice
          kind="info"
          title="Sign in to view your account"
          description="Manage your profile, saved Indian delivery addresses, and order history."
          action={
            <Link to="/login">
              <Button variant="primary" size="sm">
                Sign In / Register
              </Button>
            </Link>
          }
        />
      </section>
    );
  }

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setSavingProfile(true);
    try {
      await ensureCustomerProfile(fullName.trim(), phone.trim());
      await refreshCartAndWishlist(user);
      showNotice('Profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (event) => {
    event.preventDefault();
    if (!customerProfile?.id) return;
    if (!/^[0-9]{6}$/.test(newAddress.pincode.trim())) {
      setErrorMsg('Pincode must be exactly 6 digits.');
      return;
    }
    setErrorMsg('');
    setSavingAddress(true);
    try {
      await saveCustomerAddress(customerProfile.id, newAddress);
      const refreshed = await fetchCustomerAddresses(customerProfile.id);
      setAddresses(refreshed);
      setNewAddress(EMPTY_ADDR);
      setShowAddressForm(false);
      showNotice('Address saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (addrId) => {
    if (!customerProfile?.id) return;
    try {
      await deleteCustomerAddress(customerProfile.id, addrId);
      setAddresses((prev) => prev.filter((a) => a.id !== addrId));
      showNotice('Address removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove address.');
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    navigate('/');
  };

  return (
    <section className="vistora-container py-12 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-sand)] pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            My Account
          </p>
          <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            Welcome, {customerProfile?.full_name || user.email}
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/orders">
            <Button variant="secondary" size="sm">
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>My Orders</span>
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      {verifiedNotice ? (
        <StateNotice
          kind="success"
          title="Your email address has been verified"
          description="Welcome to VISTORA. Your customer account is active."
        />
      ) : null}

      {errorMsg ? <StateNotice kind="error" title={errorMsg} /> : null}

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <form
            onSubmit={handleProfileSave}
            className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4"
          >
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Profile Details</h2>
            <Input label="Email" value={user.email || ''} disabled />
            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="Mobile Number"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
            />
            <Button type="submit" variant="primary" isLoading={savingProfile}>
              Save Changes
            </Button>
          </form>
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Saved Addresses</h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddressForm((v) => !v)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{showAddressForm ? 'Cancel' : 'Add Address'}</span>
            </Button>
          </div>

          {showAddressForm ? (
            <form
              onSubmit={handleAddAddress}
              className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-cream)] p-6 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Address Label"
                  required
                  value={newAddress.label}
                  onChange={(e) => setNewAddress((p) => ({ ...p, label: e.target.value }))}
                  placeholder="Home / Office"
                />
                <Input
                  label="Recipient Name"
                  required
                  value={newAddress.recipient_name}
                  onChange={(e) => setNewAddress((p) => ({ ...p, recipient_name: e.target.value }))}
                />
                <Input
                  label="Phone"
                  required
                  value={newAddress.phone}
                  onChange={(e) => setNewAddress((p) => ({ ...p, phone: e.target.value }))}
                />
                <Input
                  label="Pincode"
                  required
                  maxLength={6}
                  value={newAddress.pincode}
                  onChange={(e) => setNewAddress((p) => ({ ...p, pincode: e.target.value }))}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Address Line 1"
                    required
                    value={newAddress.line1}
                    onChange={(e) => setNewAddress((p) => ({ ...p, line1: e.target.value }))}
                  />
                </div>
                <Input
                  label="City"
                  required
                  value={newAddress.city}
                  onChange={(e) => setNewAddress((p) => ({ ...p, city: e.target.value }))}
                />
                <Input
                  label="State"
                  required
                  value={newAddress.state}
                  onChange={(e) => setNewAddress((p) => ({ ...p, state: e.target.value }))}
                />
              </div>
              <Button type="submit" variant="primary" isLoading={savingAddress}>
                Save Address
              </Button>
            </form>
          ) : null}

          {addresses.length === 0 ? (
            <StateNotice
              kind="empty"
              title="No saved addresses yet"
              description="Add a delivery address for faster checkout."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-5 text-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-ink)]">
                        <MapPin className="h-3.5 w-3.5 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
                        {addr.label}
                      </span>
                      {addr.is_default_shipping ? <Badge tone="blush">Default</Badge> : null}
                    </div>
                    <p className="mt-2 font-medium text-[var(--color-ink)]">{addr.recipient_name}</p>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ''}
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">Phone: {addr.phone}</p>
                  </div>
                  <div className="mt-4 flex justify-end border-t border-[var(--color-sand)] pt-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--color-error)] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
