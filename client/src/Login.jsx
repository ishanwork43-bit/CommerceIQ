import React, { useState } from 'react';
import { request } from './api.js';
import { Brand, Icon } from './Icon.jsx';
import warehouse from './warehouse.svg';

export default function Login({ onLogin, message }) {
  const [error, setError] = useState(message);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = form.get('email').trim();
    setBusy(true);
    setError('');
    try {
      const data = await request('/auth/login', {
        method: 'POST', body: { email, password: form.get('password') }
      });
      onLogin({ email, token: data.accessToken });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return <main className="login">
    <section className="intro">
      <Brand />
      <div className="illustration">
        <img src={warehouse} alt="" />
        <h2>Inventory management</h2>
        <p>Track stock, record sales and plan reorders.</p>
      </div>
    </section>
    <div className="sign-in">
      <form onSubmit={submit}>
        <h1>Welcome back</h1>
        <p>Sign in to your admin account.</p>
        <label>Email address
          <span className="input-icon">
            <Icon name="mail" />
            <input type="email" name="email" autoComplete="username" placeholder="you@company.com"
              maxLength={254} required />
          </span>
        </label>
        <label htmlFor="password">Password</label>
        <div className="input-icon">
          <Icon name="lock" />
          <input id="password" name="password" type={visible ? 'text' : 'password'} required
            placeholder="Enter your password" autoComplete="current-password" maxLength={128} />
          <button type="button" className="icon" onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Hide password' : 'Show password'}>
            <Icon name={visible ? 'hidden' : 'eye'} />
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'} <Icon name="right" />
        </button>
      </form>
    </div>
  </main>;
}
