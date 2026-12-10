import { useCallback, useEffect, useState } from 'react';
import { api, formatPrice } from '../api.js';

const EMPTY_FORM = {
  name: '',
  description: '',
  priceDollars: '',
  stock: '',
  category: '',
  imageUrl: '',
  isActive: true
};

const NEXT_STATUSES = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fields, setFields] = useState({});
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const orderQuery = orderStatusFilter ? `?status=${orderStatusFilter}` : '';
      const [statsData, productsData, ordersData] = await Promise.all([
        api('/api/admin/stats'),
        api('/api/admin/products'),
        api(`/api/admin/orders${orderQuery}`)
      ]);
      setStats(statsData);
      setProducts(productsData.products);
      setOrders(ordersData.orders);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [orderStatusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function startEdit(product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      priceDollars: (product.price_cents / 100).toFixed(2),
      stock: String(product.stock),
      category: product.category,
      imageUrl: product.image_url || '',
      isActive: product.is_active
    });
    setFields({});
    setNotice('');
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFields({});
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setFields({});
    setSaving(true);

    const payload = {
      name: form.name,
      description: form.description,
      priceCents: Math.round(Number(form.priceDollars) * 100),
      stock: Number(form.stock),
      category: form.category,
      imageUrl: form.imageUrl.trim() || null,
      isActive: form.isActive
    };

    try {
      if (editingId) {
        await api(`/api/admin/products/${editingId}`, { method: 'PATCH', body: payload });
        setNotice('Product updated.');
      } else {
        await api('/api/admin/products', { method: 'POST', body: payload });
        setNotice('Product created.');
      }
      resetForm();
      await loadAll();
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    setError('');
    setNotice('');
    try {
      const res = await api(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      setNotice(
        res.deleted === 'soft'
          ? `"${product.name}" has existing orders and was deactivated.`
          : `"${product.name}" deleted.`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStatusUpdate(orderId, status) {
    if (status === 'cancelled' && !window.confirm(`Cancel order #${orderId} and restore stock?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      await api(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status }
      });
      setNotice(`Order #${orderId} updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="form-stack">
      <div className="page-header">
        <h1 className="page-title">Admin</h1>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading && !stats ? (
        <p className="muted">Loading admin data...</p>
      ) : (
        <>
          {stats && (
            <section aria-label="Store statistics">
              <div className="stats-grid">
                <div className="card">
                  <div className="stat-label">Total Orders</div>
                  <div className="stat-value">{stats.totalOrders}</div>
                </div>
                <div className="card">
                  <div className="stat-label">Revenue (non-cancelled)</div>
                  <div className="stat-value">{formatPrice(stats.revenueCents)}</div>
                </div>
                <div className="card">
                  <div className="stat-label">Low-Stock Products (&le; 5)</div>
                  <div className="stat-value">{stats.lowStockProducts.length}</div>
                </div>
              </div>
            </section>
          )}

          <section className="card form-stack">
            <div className="page-header" style={{ marginBottom: 0 }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                {editingId ? `Edit Product #${editingId}` : 'Add Product'}
              </h2>
              {editingId && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>

            <form className="form-stack" onSubmit={handleSaveProduct}>
              <div className="field">
                <label htmlFor="prod-name">Name</label>
                <input
                  id="prod-name"
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                {fields.name && <span className="field-error">{fields.name}</span>}
              </div>

              <div className="field">
                <label htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  className="textarea"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
                {fields.description && <span className="field-error">{fields.description}</span>}
              </div>

              <div className="filters-bar" style={{ marginBottom: 0 }}>
                <div className="field">
                  <label htmlFor="prod-price">Price ($)</label>
                  <input
                    id="prod-price"
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.priceDollars}
                    onChange={(e) => setForm({ ...form, priceDollars: e.target.value })}
                  />
                  {fields.priceCents && <span className="field-error">{fields.priceCents}</span>}
                </div>

                <div className="field">
                  <label htmlFor="prod-stock">Stock</label>
                  <input
                    id="prod-stock"
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                  {fields.stock && <span className="field-error">{fields.stock}</span>}
                </div>

                <div className="field">
                  <label htmlFor="prod-cat">Category</label>
                  <input
                    id="prod-cat"
                    className="input"
                    required
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  />
                  {fields.category && <span className="field-error">{fields.category}</span>}
                </div>

                <div className="field">
                  <label htmlFor="prod-img">Image URL (optional)</label>
                  <input
                    id="prod-img"
                    className="input"
                    type="url"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  />
                  {fields.imageUrl && <span className="field-error">{fields.imageUrl}</span>}
                </div>
              </div>

              <div className="inline-group">
                <input
                  id="prod-active"
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <label htmlFor="prod-active">Active in catalog</label>
              </div>

              <div>
                <button type="submit" className="btn" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Update product' : 'Create product'}
                </button>
              </div>
            </form>
          </section>

          <section className="form-stack">
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Products ({products.length})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>{p.category}</td>
                      <td>{formatPrice(p.price_cents)}</td>
                      <td>{p.stock}</td>
                      <td>{p.is_active ? 'Active' : 'Inactive'}</td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => startEdit(p)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteProduct(p)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="form-stack">
            <div className="page-header" style={{ marginBottom: 0 }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Orders ({orders.length})</h2>
              <div className="inline-group">
                <label htmlFor="admin-order-filter">Filter status</label>
                <select
                  id="admin-order-filter"
                  className="select"
                  style={{ width: 'auto' }}
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                >
                  <option value="">All</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="muted">
                        No orders found.
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => (
                      <tr key={order.id}>
                        <td>#{order.id}</td>
                        <td>
                          <div>{order.user_name}</div>
                          <div className="muted">{order.user_email}</div>
                        </td>
                        <td>{formatPrice(order.total_cents)}</td>
                        <td>
                          <span className={`status-badge status-${order.status}`}>
                            {order.status}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            {(NEXT_STATUSES[order.status] || []).map((next) => (
                              <button
                                key={next}
                                type="button"
                                className={
                                  next === 'cancelled'
                                    ? 'btn btn-danger btn-sm'
                                    : 'btn btn-secondary btn-sm'
                                }
                                onClick={() => handleStatusUpdate(order.id, next)}
                              >
                                Mark {next}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
