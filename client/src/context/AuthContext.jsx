import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api.js';

const AuthContext = createContext(null);

const EMPTY_CART = { items: [], totalCents: 0, itemCount: 0 };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState(EMPTY_CART);

  const clearSession = useCallback(() => {
    setUser(null);
    setCart(EMPTY_CART);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await api('/api/cart');
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const data = await api('/api/auth/me', { skipUnauthorizedHandler: true });
        if (!active) return;
        setUser(data.user);
        const cartData = await api('/api/cart', { skipUnauthorizedHandler: true });
        if (active) setCart(cartData);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  async function login(credentials) {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: credentials,
      skipUnauthorizedHandler: true
    });
    setUser(data.user);
    await refreshCart();
    return data.user;
  }

  async function register(payload) {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: payload,
      skipUnauthorizedHandler: true
    });
    setUser(data.user);
    setCart(EMPTY_CART);
    return data.user;
  }

  async function logout() {
    await api('/api/auth/logout', { method: 'POST', skipUnauthorizedHandler: true });
    clearSession();
  }

  async function addToCart(productId, quantity = 1) {
    const data = await api('/api/cart/items', {
      method: 'POST',
      body: { productId, quantity }
    });
    setCart(data);
    return data;
  }

  async function updateCartItem(productId, quantity) {
    const data = await api(`/api/cart/items/${productId}`, {
      method: 'PATCH',
      body: { quantity }
    });
    setCart(data);
    return data;
  }

  async function removeCartItem(productId) {
    const data = await api(`/api/cart/items/${productId}`, {
      method: 'DELETE'
    });
    setCart(data);
    return data;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        cart,
        refreshCart,
        login,
        register,
        logout,
        addToCart,
        updateCartItem,
        removeCartItem
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
