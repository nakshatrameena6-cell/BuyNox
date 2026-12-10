import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, cart, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            BuyNox
          </Link>
          <nav className="nav" aria-label="Main navigation">
            <NavLink to="/" end className="nav-link">
              Catalog
            </NavLink>
            <NavLink to="/cart" className="nav-link">
              Cart ({cart.itemCount})
            </NavLink>
            {user && (
              <NavLink to="/orders" className="nav-link">
                Orders
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className="nav-link">
                Admin
              </NavLink>
            )}
            {user ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleLogout}
              >
                Logout ({user.name})
              </button>
            ) : (
              <>
                <NavLink to="/login" className="nav-link">
                  Login
                </NavLink>
                <NavLink to="/register" className="nav-link">
                  Register
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="container main-content">
        <Outlet />
      </main>
    </>
  );
}
