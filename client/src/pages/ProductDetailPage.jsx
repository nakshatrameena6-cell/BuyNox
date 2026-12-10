import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import ProductImage from '../components/ProductImage.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user, addToCart } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api(`/api/products/${id}`)
      .then((data) => {
        if (active) setProduct(data.product);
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

  async function handleAdd(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await addToCart(product.id, Number(quantity));
      setNotice('Added to cart.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="muted">Loading product...</p>;
  if (error && !product) return <div className="alert alert-error">{error}</div>;
  if (!product) return null;

  const maxQty = Math.min(20, product.stock);

  return (
    <div>
      <p>
        <Link to="/">&larr; Back to catalog</Link>
      </p>

      <div className="card detail-layout">
        <ProductImage imageUrl={product.image_url} name={product.name} />
        <div className="form-stack">
          <div className="product-category">{product.category}</div>
          <h1 className="page-title">{product.name}</h1>
          <div className="product-price">{formatPrice(product.price_cents)}</div>
          <p>{product.description}</p>
          <div className="product-stock">
            {product.stock > 0 ? `${product.stock} available` : 'Out of stock'}
          </div>

          {notice && <div className="alert alert-success">{notice}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleAdd} className="inline-group">
            <div className="field">
              <label htmlFor="detail-qty">Quantity</label>
              <input
                id="detail-qty"
                className="input qty-input"
                type="number"
                min="1"
                max={Math.max(1, maxQty)}
                value={quantity}
                disabled={product.stock === 0}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn"
              disabled={product.stock === 0}
            >
              {product.stock === 0 ? 'Out of stock' : 'Add to cart'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
