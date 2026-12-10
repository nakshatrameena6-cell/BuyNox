import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import ProductImage from '../components/ProductImage.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function CatalogPage() {
  const { user, addToCart } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [minDollars, setMinDollars] = useState('');
  const [maxDollars, setMaxDollars] = useState('');
  const [sortOption, setSortOption] = useState('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    api('/api/categories')
      .then((data) => setCategories(data.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchProducts() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (category) params.set('category', category);
        if (minDollars !== '') params.set('minPrice', String(Math.round(Number(minDollars) * 100)));
        if (maxDollars !== '') params.set('maxPrice', String(Math.round(Number(maxDollars) * 100)));

        if (sortOption === 'price_asc') {
          params.set('sort', 'price');
          params.set('order', 'asc');
        } else if (sortOption === 'price_desc') {
          params.set('sort', 'price');
          params.set('order', 'desc');
        } else if (sortOption === 'name') {
          params.set('sort', 'name');
          params.set('order', 'asc');
        } else {
          params.set('sort', 'newest');
        }

        params.set('page', String(page));
        params.set('limit', '9');

        const data = await api(`/api/products?${params.toString()}`);
        if (!active) return;
        setProducts(data.products);
        setPagination(data.pagination);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchProducts();
    return () => {
      active = false;
    };
  }, [q, category, minDollars, maxDollars, sortOption, page]);

  async function handleAdd(product) {
    setError('');
    setNotice('');
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      await addToCart(product.id, 1);
      setNotice(`Added "${product.name}" to cart.`);
    } catch (err) {
      setError(err.message);
    }
  }

  function resetFilters() {
    setQ('');
    setCategory('');
    setMinDollars('');
    setMaxDollars('');
    setSortOption('newest');
    setPage(1);
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Catalog</h1>
        <span className="muted">{pagination.total} products</span>
      </div>

      <div className="card filters-bar">
        <div className="field">
          <label htmlFor="filter-q">Search</label>
          <input
            id="filter-q"
            className="input"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search products"
          />
        </div>
        <div className="field">
          <label htmlFor="filter-category">Category</label>
          <select
            id="filter-category"
            className="select"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="filter-min">Min price ($)</label>
          <input
            id="filter-min"
            className="input"
            type="number"
            min="0"
            step="1"
            value={minDollars}
            onChange={(e) => {
              setMinDollars(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="filter-max">Max price ($)</label>
          <input
            id="filter-max"
            className="input"
            type="number"
            min="0"
            step="1"
            value={maxDollars}
            onChange={(e) => {
              setMaxDollars(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="filter-sort">Sort</label>
          <select
            id="filter-sort"
            className="select"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>
        <button type="button" className="btn btn-secondary" onClick={resetFilters}>
          Reset
        </button>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading products...</p>
      ) : products.length === 0 ? (
        <div className="card">
          <p className="muted">No products match your filters.</p>
        </div>
      ) : (
        <>
          <div className="product-grid">
            {products.map((product) => (
              <article key={product.id} className="card product-card">
                <ProductImage imageUrl={product.image_url} name={product.name} />
                <div className="product-meta">
                  <span className="product-category">{product.category}</span>
                  <span className="product-price">{formatPrice(product.price_cents)}</span>
                </div>
                <h2 className="product-title">
                  <Link to={`/products/${product.id}`}>{product.name}</Link>
                </h2>
                <div className="product-stock">
                  {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                </div>
                <div className="product-actions">
                  <Link to={`/products/${product.id}`} className="btn btn-secondary">
                    Details
                  </Link>
                  <button
                    type="button"
                    className="btn"
                    disabled={product.stock === 0}
                    onClick={() => handleAdd(product)}
                  >
                    {product.stock === 0 ? 'Sold out' : 'Add to cart'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="muted">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
