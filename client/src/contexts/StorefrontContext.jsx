import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import {
  ensureCustomerProfile,
  fetchProductsByIds,
  fetchStorefrontBootstrap,
  fetchUserCart,
  fetchUserWishlist,
  pushRecentlyViewed,
  readGuestCart,
  readGuestWishlist,
  readRecentlyViewed,
  syncUserCartItem,
  toggleWishlistDbItem,
  writeGuestCart,
  writeGuestWishlist,
} from '@/services/storefrontService';

/** @type {import('react').Context<any>} */
const StorefrontContext = createContext(null);

export function StorefrontProvider({ children }) {
  const [user, setUser] = useState(null);
  const [customerProfile, setCustomerProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [bootstrap, setBootstrap] = useState({
    categories: [],
    brands: [],
    banners: [],
    businessSettings: null,
    shippingSettings: null,
  });

  const [cartItems, setCartItems] = useState([]);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState(() => readRecentlyViewed());
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showNotice = useCallback((message, tone = 'success') => {
    setToastMessage({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await fetchStorefrontBootstrap();
      setBootstrap(data);
    } catch {
      // Handled gracefully with defaults if Supabase tables aren't initialized yet
    }
  }, []);

  const refreshCartAndWishlist = useCallback(async (authUser) => {
    if (authUser) {
      try {
        const guestCart = readGuestCart();
        for (const gItem of guestCart) {
          await syncUserCartItem(authUser.id, gItem.product_id, gItem.variant_id || null, gItem.quantity);
        }
        if (guestCart.length > 0) {
          writeGuestCart([]);
        }
        const [profile, cartRes, wishItems] = await Promise.all([
          ensureCustomerProfile(),
          fetchUserCart(authUser.id),
          fetchUserWishlist(authUser.id),
        ]);
        setCustomerProfile(profile);
        setCartItems(cartRes.items || []);
        setWishlistItems(wishItems || []);
        return;
      } catch {
        // Fallback safely if RPC/tables are pending
      }
    }

    setCustomerProfile(null);
    const guestCart = readGuestCart();
    const guestWish = readGuestWishlist();
    const allIds = Array.from(
      new Set([
        ...guestCart.map((c) => c.product_id),
        ...guestWish.map((w) => w.product_id),
      ])
    );

    if (allIds.length > 0) {
      try {
        const products = await fetchProductsByIds(allIds);
        const byId = new Map(products.map((p) => [p.id, p]));
        setCartItems(
          guestCart
            .filter((item) => byId.has(item.product_id))
            .map((item) => ({ ...item, product: byId.get(item.product_id) }))
        );
        setWishlistItems(
          guestWish
            .filter((item) => byId.has(item.product_id))
            .map((item) => ({ ...item, product: byId.get(item.product_id) }))
        );
        return;
      } catch {
        // Ignore offline/uninitialized DB errors
      }
    }

    setCartItems([]);
    setWishlistItems([]);
  }, []);

  useEffect(() => {
    loadBootstrap();
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user || null;
      setUser(sessionUser);
      setAuthLoading(false);
      refreshCartAndWishlist(sessionUser);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      setUser(nextUser);
      setAuthLoading(false);
      refreshCartAndWishlist(nextUser);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadBootstrap, refreshCartAndWishlist]);

  const addToCart = useCallback(
    async (product, variantId = null, quantity = 1, openDrawer = true) => {
      if (!product?.id) return;
      const cleanQty = Math.max(1, Number(quantity) || 1);

      if (user) {
        const existing = cartItems.find(
          (item) => item.product_id === product.id && (item.variant_id || null) === (variantId || null)
        );
        const nextQty = (existing?.quantity || 0) + cleanQty;
        await syncUserCartItem(user.id, product.id, variantId || null, nextQty);
        await refreshCartAndWishlist(user);
      } else {
        const guest = readGuestCart();
        const idx = guest.findIndex(
          (item) => item.product_id === product.id && (item.variant_id || null) === (variantId || null)
        );
        if (idx >= 0) {
          guest[idx].quantity += cleanQty;
        } else {
          guest.push({ product_id: product.id, variant_id: variantId || null, quantity: cleanQty });
        }
        writeGuestCart(guest);
        await refreshCartAndWishlist(null);
      }

      if (openDrawer) setCartDrawerOpen(true);
      showNotice(`${product.name} added to your bag.`);
    },
    [user, cartItems, refreshCartAndWishlist, showNotice]
  );

  const updateCartQty = useCallback(
    async (productId, variantId = null, quantity = 1) => {
      const cleanQty = Math.max(0, Number(quantity) || 0);
      if (user) {
        await syncUserCartItem(user.id, productId, variantId || null, cleanQty);
        await refreshCartAndWishlist(user);
      } else {
        let guest = readGuestCart();
        if (cleanQty <= 0) {
          guest = guest.filter(
            (item) => !(item.product_id === productId && (item.variant_id || null) === (variantId || null))
          );
        } else {
          guest = guest.map((item) =>
            item.product_id === productId && (item.variant_id || null) === (variantId || null)
              ? { ...item, quantity: cleanQty }
              : item
          );
        }
        writeGuestCart(guest);
        await refreshCartAndWishlist(null);
      }
    },
    [user, refreshCartAndWishlist]
  );

  const clearCartLocal = useCallback(async () => {
    writeGuestCart([]);
    setAppliedCoupon('');
    setCartItems([]);
    if (user) {
      await refreshCartAndWishlist(user);
    }
  }, [user, refreshCartAndWishlist]);

  const toggleWishlist = useCallback(
    async (product, variantId = null) => {
      if (!product?.id) return;
      if (user) {
        const res = await toggleWishlistDbItem(user.id, product.id, variantId || null);
        await refreshCartAndWishlist(user);
        showNotice(res.added ? `${product.name} saved to wishlist.` : `${product.name} removed from wishlist.`);
      } else {
        const guest = readGuestWishlist();
        const exists = guest.some(
          (item) => item.product_id === product.id && (item.variant_id || null) === (variantId || null)
        );
        const next = exists
          ? guest.filter(
              (item) => !(item.product_id === product.id && (item.variant_id || null) === (variantId || null))
            )
          : [{ product_id: product.id, variant_id: variantId || null }, ...guest];
        writeGuestWishlist(next);
        await refreshCartAndWishlist(null);
        showNotice(exists ? `${product.name} removed from wishlist.` : `${product.name} saved to wishlist.`);
      }
    },
    [user, refreshCartAndWishlist, showNotice]
  );

  const isInWishlist = useCallback(
    (productId, variantId = null) =>
      wishlistItems.some(
        (item) =>
          item.product_id === productId &&
          (variantId === null || (item.variant_id || null) === variantId)
      ),
    [wishlistItems]
  );

  const recordProductView = useCallback((product) => {
    if (!product?.id) return;
    const summary = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      primaryImage: product.primaryImage,
      mrp: product.mrp,
      selling_price: product.selling_price,
      brandName: product.brand?.name || '',
    };
    setRecentlyViewed(pushRecentlyViewed(summary));
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const variant = item.variant_id
          ? item.product?.variants?.find((v) => v.id === item.variant_id)
          : null;
        const unitPrice = Number(variant?.selling_price ?? item.product?.selling_price ?? 0);
        return sum + unitPrice * Number(item.quantity || 0);
      }, 0),
    [cartItems]
  );

  const value = useMemo(
    () => ({
      user,
      customerProfile,
      authLoading,
      bootstrap,
      cartItems,
      cartCount,
      cartSubtotal,
      wishlistItems,
      recentlyViewed,
      appliedCoupon,
      setAppliedCoupon,
      isCartDrawerOpen,
      setCartDrawerOpen,
      isSearchOpen,
      setSearchOpen,
      toastMessage,
      setToastMessage,
      showNotice,
      addToCart,
      updateCartQty,
      clearCartLocal,
      toggleWishlist,
      isInWishlist,
      recordProductView,
      refreshCartAndWishlist,
      refreshBootstrap: loadBootstrap,
    }),
    [
      user,
      customerProfile,
      authLoading,
      bootstrap,
      cartItems,
      cartCount,
      cartSubtotal,
      wishlistItems,
      recentlyViewed,
      appliedCoupon,
      isCartDrawerOpen,
      isSearchOpen,
      toastMessage,
      showNotice,
      addToCart,
      updateCartQty,
      clearCartLocal,
      toggleWishlist,
      isInWishlist,
      recordProductView,
      refreshCartAndWishlist,
      loadBootstrap,
    ]
  );

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>;
}

/** @returns {any} */
export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error('useStorefront must be used inside StorefrontProvider.');
  }
  return ctx;
}
