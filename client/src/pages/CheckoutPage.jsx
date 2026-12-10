import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function CheckoutPage() {
  const { user, cart, refreshCart } = useAuth();
  const navigate = useNavigate();

  const [shippingName, setShippingName] = useState(user?.name || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (cart.items.length === 0) {
    return (
      <div className="card">
        <h1 className="page-title">Checkout</h1>
        <p className="muted">Your cart is empty.</p>
        <Link to="/" className="btn">
          Browse catalog
        </Link>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFields({});
    setSubmitting(true);
    try {
      const data = await api('/api/orders', {
        method: 'POST',
        body: { shippingName, shippingAddress, shippingPhone }
      });
      await refreshCart();
      navigate(`/orders/${data.order.id}`);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Checkout</h1>
      </div>

      <div className="alert alert-info">
        Payment is not collected online. Orders are placed as pay on delivery.
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="checkout-layout">
        <form className="card form-stack" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="shipping-name">Recipient name</label>
            <input
              id="shipping-name"
              className="input"
              required
              value={shippingName}
              onChange={(e) => setShippingName(e.target.value)}
            />
            {fields.shippingName && <span className="field-error">{fields.shippingName}</span>}
          </div>

          <div className="field">
            <label htmlFor="shipping-address">Shipping address</label>
            <textarea
              id="shipping-address"
              className="textarea"
              required
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
            />
            {fields.shippingAddress && (
              <span className="field-error">{fields.shippingAddress}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="shipping-phone">Phone number</label>
            <input
              id="shipping-phone"
              className="input"
              type="tel"
              required
              value={shippingPhone}
              onChange={(e) => setShippingPhone(e.target.value)}
            />
            {fields.shippingPhone && <span className="field-error">{fields.shippingPhone}</span>}
          </div>

          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Placing order...' : 'Place order (Pay on delivery)'}
          </button>
        </form>

        <aside className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.125rem' }}>Order summary</h2>
          {cart.items.map((item) => (
            <div key={item.product_id} className="summary-row">
              <span>
                {item.name} &times; {item.quantity}
              </span>
              <span>{formatPrice(item.price_cents * item.quantity)}</span>
            </div>
          ))}
          <div className="summary-row summary-total">
            <span>Total</span>
            <span>{formatPrice(cart.totalCents)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
