import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setFields({});
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1 className="page-title" style={{ marginBottom: '1rem' }}>
        Create Account
      </h1>

      {error && <div className="alert alert-error">{error}</div>}

      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="reg-name">Name</label>
          <input
            id="reg-name"
            className="input"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {fields.name && <span className="field-error">{fields.name}</span>}
        </div>

        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            className="input"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {fields.email && <span className="field-error">{fields.email}</span>}
        </div>

        <div className="field">
          <label htmlFor="reg-password">Password (minimum 8 characters)</label>
          <input
            id="reg-password"
            className="input"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {fields.password && <span className="field-error">{fields.password}</span>}
        </div>

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Creating account...' : 'Register'}
        </button>
      </form>

      <p className="muted" style={{ marginBottom: 0, marginTop: '1rem' }}>
        Already registered? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}
