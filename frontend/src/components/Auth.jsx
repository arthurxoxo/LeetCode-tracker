import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    title: 'Direct LeetCode Auto-Sync',
    desc: 'Link your username to pull solved counts, difficulty tags, and recent submissions.',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <polyline points="21 3 21 9 15 9" />
      </svg>
    ),
    tone: 'indigo',
  },
  {
    title: 'Accurate Local-Time Streaks',
    desc: 'Tracks consecutive active days using your local timezone with zero UTC off-by-one drift.',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 3z" />
      </svg>
    ),
    tone: 'amber',
  },
  {
    title: 'Full-Year Activity Heatmap',
    desc: 'Visualize daily consistency across 52 weeks, topic distribution, and your 12-week solve curve.',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
    tone: 'emerald',
  },
  {
    title: 'Structured Revision Queue',
    desc: 'Log notes, tag patterns, filter by difficulty, and keep tricky problems queued for review.',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
    tone: 'sky',
  },
];

export default function Auth() {
  const { login, register, message, setMessage } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    let success = false;
    if (isLogin) {
      success = await login(formData.email, formData.password);
    } else {
      success = await register(formData.name, formData.email, formData.password);
    }
    setLoading(false);
    if (success) {
      setFormData({ name: '', email: '', password: '' });
    }
  };

  const handleToggle = (mode) => {
    setIsLogin(mode === 'login');
    setMessage('');
  };

  return (
    <div className="auth-shell">
      <div className="auth-split">
        {/* Left Feature Showcase */}
        <section className="auth-showcase">
          <div className="showcase-brand">
            <span className="brand-logo">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
                <line x1="14" y1="4" x2="10" y2="20" />
              </svg>
            </span>
            <div>
              <span className="showcase-brand-name">LeetCode Tracker</span>
              <span className="showcase-status-pill">
                <span className="status-dot" />
                Progress &amp; Analytics Suite
              </span>
            </div>
          </div>

          <h1 className="showcase-title">
            Track every solve.
            <span>Build an unbreakable streak.</span>
          </h1>
          <p className="showcase-subtitle">
            A focused workspace for developers preparing for technical interviews —
            combining live LeetCode syncing, difficulty analytics, and spaced revision notes.
          </p>

          <div className="showcase-features">
            {FEATURES.map((feat) => (
              <div key={feat.title} className="showcase-feature-item">
                <div className={`showcase-feature-icon ${feat.tone}`}>
                  {feat.icon}
                </div>
                <div className="showcase-feature-copy">
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="showcase-meta-strip">
            <div className="showcase-meta-item">
              <span className="meta-dot easy" />
              <span>Easy</span>
            </div>
            <div className="showcase-meta-item">
              <span className="meta-dot medium" />
              <span>Medium</span>
            </div>
            <div className="showcase-meta-item">
              <span className="meta-dot hard" />
              <span>Hard</span>
            </div>
            <span className="showcase-meta-divider" />
            <span className="showcase-meta-caption">52-Week Heatmap &bull; Topic Tags &bull; Badges</span>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="auth-panel">
          <div className="card auth-card">
            <div className="auth-card-head">
              <h2>{isLogin ? 'Welcome back' : 'Create your workspace'}</h2>
              <p>
                {isLogin
                  ? 'Sign in to access your dashboard, streaks, and saved problem notes.'
                  : 'Get started in seconds — link your LeetCode account right after signup.'}
              </p>
            </div>

            <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                className={isLogin ? 'active' : ''}
                onClick={() => handleToggle('login')}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                className={!isLogin ? 'active' : ''}
                onClick={() => handleToggle('register')}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {!isLogin && (
                <div className="form-group">
                  <label htmlFor="name-input">Full Name</label>
                  <input
                    id="name-input"
                    type="text"
                    autoComplete="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Doe"
                    required
                  />
                </div>
              )}
              <div className="form-group">
                <label htmlFor="email-input">Email Address</label>
                <input
                  id="email-input"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="password-input">Password</label>
                <input
                  id="password-input"
                  type="password"
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="••••••••"
                  required
                />
              </div>

              <button type="submit" className="btn-primary auth-submit-btn" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    <span>{isLogin ? 'Signing in...' : 'Creating account...'}</span>
                  </>
                ) : isLogin ? (
                  'Sign Into Dashboard'
                ) : (
                  'Create Account'
                )}
              </button>
            </form>

            {message && (
              <div className={`auth-message ${message.toLowerCase().includes('success') ? 'success' : 'error'}`}>
                {message}
              </div>
            )}

            <p className="auth-card-footer">
              {isLogin ? "New here? " : 'Already have an account? '}
              <button
                type="button"
                className="auth-inline-link"
                onClick={() => handleToggle(isLogin ? 'register' : 'login')}
              >
                {isLogin ? 'Create a free account' : 'Sign in instead'}
              </button>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
