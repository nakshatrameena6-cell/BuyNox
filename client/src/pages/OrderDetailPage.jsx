import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

const STEPS = ['pending', 'confirmed', 'shipped', 'delivered'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api(`/api/orders/${id}`)
      .then((data) => {
        if (active) setOrder(data.order);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleCancel() {
    if (!window.confirm('Cancel this order and restore item stock?')) return;
    setError('');
    setCancelling(true);
    try {
      const data = await api(`/api/orders/${id}/cancel`, { method: 'POST' });
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <p className="muted">Loading order...</p>;
  if (error && !order) return <div className="alert alert-error">{error}</div>;
  if (!order) return null;

  const activeStepIndex = STEPS.indexOf(order.status);

  return (
    <div>
      <p>
        <Link to="/orders">&larr; Back to orders</Link>
      </p>

      <div className="page-header">
        <h1 className="page-title">Order #{order.id}</h1>
        <span className={`status-badge status-${order.status}`}>{order.status}</span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card form-stack">
        {order.status === 'cancelled' ? (
          <div className="alert alert-error" style={{ marginBottom: 0 }}>
            This order was cancelled.
          </div>
        ) : (
          <div className="progress-steps" aria-label="Order progress">
            {STEPS.map((step, index) => (
              <div
                key={step}
                className={`progress-step ${index <= activeStepIndex ? 'done' : ''}`}
              >
                {step}
              </div>
            ))}
          </div>
        )}

        <div>
          <strong>Shipping to:</strong> {order.shipping_name} &middot; {order.shipping_phone}
          <div className="muted">{order.shipping_address}</div>
          <div className="muted">Payment method: Pay on delivery</div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Unit Price</th>
                <th>Qty</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.product_name}</td>
                  <td>{formatPrice(item.unit_price_cents)}</td>
                  <td>{item.quantity}</td>
                  <td>{formatPrice(item.unit_price_cents * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="summary-row summary-total">
          <span>Total</span>
          <span>{formatPrice(order.total_cents)}</span>
        </div>

        {order.status === 'pending' && (
          <div>
            <button
              type="button"
              className="btn btn-danger"
              disabled={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? 'Cancelling...' : 'Cancel order'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
