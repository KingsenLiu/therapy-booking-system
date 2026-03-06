'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL || '';

export default function CancelPage() {
  const [token, setToken] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    const t = params.get('token');
    if (t) setToken(t);
  }, []);

  const handleCancel = async (e) => {
    e.preventDefault();
    if (!token) {
      setMessage('Invalid cancel link');
      setStatus('error');
      return;
    }
    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch(`${API}/api/appointments/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cancel failed');
      setStatus('success');
      setMessage('Your appointment has been cancelled.');
    } catch (e) {
      setStatus('error');
      setMessage(e.message);
    }
  };

  return (
    <div className="container">
      <nav className="nav">
        <Link href="/">Home</Link>
        <Link href="/book">Book</Link>
      </nav>
      <div className="card" style={{ maxWidth: 420, margin: '4rem auto' }}>
        <h2>Cancel appointment</h2>
        {status === 'success' ? (
          <p style={{ color: 'var(--success)' }}>{message}</p>
        ) : (
          <>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Cancel this appointment? Please cancel at least 24 hours before your session.
            </p>
            {message && <p style={{ color: '#f87171', marginBottom: '1rem' }}>{message}</p>}
            <button
              className="btn btn-primary"
              onClick={handleCancel}
              disabled={status === 'loading' || !token}
            >
              {status === 'loading' ? 'Processing...' : 'Confirm cancellation'}
            </button>
          </>
        )}
        <Link href="/" style={{ display: 'inline-block', marginTop: '1rem' }}>
          Back to home
        </Link>
      </div>
    </div>
  );
}
