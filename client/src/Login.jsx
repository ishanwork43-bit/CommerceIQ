import React, { useState } from 'react';
import { request } from './api.js';
import { Brand, Icon } from './Icon.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import warehouse from './warehouse.svg';

function ShopGuide() {
  return <section className="intro" aria-label="About CommerceIQ">
    <div className="intro-heading">
      <h2>Track stock.<br /><span>Plan reorders.</span></h2>
      <img src={warehouse} alt="" />
    </div>
    <h3>Features</h3>
    <ul className="features">
      <li><Icon name="box" />Manage products and stock levels.</li>
      <li><Icon name="chart" />Forecast demand using seven days of sales.</li>
      <li><Icon name="bell" />Get alerts when it’s time to reorder.</li>
      <li><Icon name="refresh" />See stock changes in real time.</li>
      <li><Icon name="lock" />Keep each shop’s data separate.</li>
    </ul>
    <h3>How it works</h3>
    <ol className="steps">
      <li>Create shop</li>
      <li>Add products</li>
      <li>Record sales</li>
      <li>Plan restocking</li>
    </ol>
  </section>;
}

export default function Login({ onLogin, message }) {
  const [signup, setSignup] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState(message);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  function switchForm() {
    setSignup(!signup);
    setVisible(false);
    setError('');
    setSuccess('');
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = form.get('email').trim();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (signup) {
        const body = Object.fromEntries(form);
        if (body.password !== body.confirmPassword) throw new Error('Passwords do not match.');
        const result = await request('/auth/register', { method: 'POST', body });
        switchForm();
        setSuccess(result.message);
        setBusy(false);
        return;
      }
      const data = await request('/auth/login', {
        method: 'POST', body: { email, password: form.get('password') }
      });
      onLogin({ email, token: data.accessToken, role: data.role, shopName: data.shopName });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return <main className="login">
    <div className="login-bar">
      <Brand />
      <ThemeToggle />
    </div>
    <div className="sign-in">
      <form key={signup ? 'signup' : 'login'} onSubmit={submit}>
        <h1>{signup ? 'Create your shop' : 'Welcome back'}</h1>
        <p>{signup ? 'Register a new shopkeeper account.' : 'Sign in to manage your inventory.'}</p>
        {success && <p role="status">{success}</p>}
        {signup && <div className="names">
          <label>Owner name
            <input id="ownerName" name="ownerName" autoComplete="name" required maxLength={80} />
          </label>
          <label>Shop name
            <input id="shopName" name="shopName" autoComplete="organization" required maxLength={100} />
          </label>
        </div>}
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
            placeholder="Enter your password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 12 : undefined} maxLength={signup ? 72 : 128} />
          <button type="button" className="icon" onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Hide password' : 'Show password'}>
            <Icon name={visible ? 'hidden' : 'eye'} />
          </button>
        </div>
        {signup && <>
          <small>At least 12 characters, up to 72 bytes.</small>
          <label htmlFor="confirmPassword">Confirm password</label>
          <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required maxLength={72} />
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : signup ? 'Create shop' : 'Sign in'} <Icon name="right" />
        </button>
        <p className="switch-form">
          {signup ? 'Already registered?' : 'New shopkeeper?'}{' '}
          <button className="link" type="button" disabled={busy} onClick={switchForm}>
            {signup ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </form>
    </div>
    <ShopGuide />
  </main>;
}
