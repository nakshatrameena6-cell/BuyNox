import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api('/api/orders')
      .then((data) => {
        if (active) setOrders(data.orders);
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
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Your Orders</h1>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="card">
          <p className="muted">You have not placed any orders yet.</p>
          <Link to="/" className="btn">
            Browse catalog
          </Link>
        </div>
      ) : (
        <div className="cart-list">
          {orders.map((order) => (
            <div key={order.id} className="card cart-item">
              <div>
                <Link to={`/orders/${order.id}`}>
                  <strong>Order #{order.id}</strong>
                </Link>
                <div className="muted">
                  {new Date(order.created_at).toLocaleDateString()} &middot;{' '}
                  {order.items.length} item(s)
                </div>
              </div>
              <div className="inline-group">
                <span className={`status-badge status-${order.status}`}>{order.status}</span>
                <strong>{formatPrice(order.total_cents)}</strong>
                <Link to={`/orders/${order.id}`} className="btn btn-secondary btn-sm">
                  View
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
