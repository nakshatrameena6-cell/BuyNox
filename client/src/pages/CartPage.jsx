import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function CartPage() {
  const { cart, updateCartItem, removeCartItem } = useAuth();
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function handleQuantityChange(productId, nextQty) {
    const qty = Number(nextQty);
    if (!Number.isInteger(qty) || qty < 1) return;
    setError('');
    setBusyId(productId);
    try {
      await updateCartItem(productId, qty);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item) {
    if (!window.confirm(`Remove "${item.name}" from cart?`)) return;
    setError('');
    setBusyId(item.product_id);
    try {
      await removeCartItem(item.product_id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Cart</h1>
        <Link to="/" className="btn btn-secondary">
          Continue shopping
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {cart.items.length === 0 ? (
        <div className="card">
          <p className="muted">Your cart is empty.</p>
          <Link to="/" className="btn">
            Browse catalog
          </Link>
        </div>
      ) : (
        <div className="form-stack">
          <div className="cart-list">
            {cart.items.map((item) => (
              <div key={item.product_id} className="card cart-item">
                <div>
                  <Link to={`/products/${item.product_id}`}>
                    <strong>{item.name}</strong>
                  </Link>
                  <div className="muted">
                    {formatPrice(item.price_cents)} each &middot; {item.stock} in stock
                  </div>
                </div>
                <div className="cart-item-controls">
                  <label htmlFor={`qty-${item.product_id}`}>Qty</label>
                  <input
                    id={`qty-${item.product_id}`}
                    className="input qty-input"
                    type="number"
                    min="1"
                    max={Math.min(20, Math.max(1, item.stock))}
                    value={item.quantity}
                    disabled={busyId === item.product_id}
                    onChange={(e) => handleQuantityChange(item.product_id, e.target.value)}
                  />
                  <span>{formatPrice(item.price_cents * item.quantity)}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === item.product_id}
                    onClick={() => handleRemove(item)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="summary-row summary-total">
              <span>Total</span>
              <span>{formatPrice(cart.totalCents)}</span>
            </div>
            <div style={{ marginTop: '1rem' }}>
              <Link to="/checkout" className="btn">
                Proceed to checkout
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
