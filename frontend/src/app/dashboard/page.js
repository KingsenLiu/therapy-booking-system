'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';

const API = process.env.NEXT_PUBLIC_API_URL || '';

const STATUS_MAP = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  completed: 'Completed',
  canceled: 'Canceled',
  no_show: 'No-show',
};

export default function DashboardPage() {
  const [today, setToday] = useState([]);
  const [revenue, setRevenue] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/api/dashboard/today`).then((r) => r.json()),
      fetch(`${API}/api/dashboard/revenue?period=week`).then((r) => r.json()),
    ])
      .then(([todayData, revData]) => {
        setToday(Array.isArray(todayData) ? todayData : []);
        setRevenue(revData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleStatusChange = async (appId, newStatus) => {
    try {
      const res = await fetch(`${API}/api/appointments/${appId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      setToday((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a))
      );
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="container">
      <nav className="nav">
        <Link href="/">Home</Link>
        <Link href="/book">Book</Link>
        <Link href="/dashboard">Therapist Dashboard</Link>
      </nav>
      <h1>Therapist Dashboard</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="card">
          <h2>Today&apos;s overview</h2>
          {loading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
          ) : (
            <p style={{ fontSize: '1.5rem', margin: 0 }}>
              {today.length} appointment{today.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        <div className="card">
          <h2>This week&apos;s revenue</h2>
          {loading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
          ) : (
            <p style={{ fontSize: '1.5rem', margin: 0 }}>
              ${revenue.total_dollars || '0.00'} ({revenue.count || 0} completed)
            </p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Today&apos;s appointments</h2>
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
        ) : today.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No appointments today</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--card)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem' }}>Time</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem' }}>Patient</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem' }}>Service</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem' }}>Status</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {today.map((a) => (
                  <tr key={a.id} style={{ borderBottom: '1px solid var(--card)' }}>
                    <td style={{ padding: '0.75rem' }}>
                      {format(new Date(a.start_time), 'HH:mm', { locale: enUS })}
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      {a.recipient_name || a.patient_name} {a.phone}
                    </td>
                    <td style={{ padding: '0.75rem' }}>{a.service_name}</td>
                    <td style={{ padding: '0.75rem' }}>{STATUS_MAP[a.status] || a.status}</td>
                    <td style={{ padding: '0.75rem' }}>
                      {a.status === 'confirmed' && (
                        <>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', marginRight: '0.5rem' }}
                            onClick={() => handleStatusChange(a.id, 'completed')}
                          >
                            Complete
                          </button>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                            onClick={() => handleStatusChange(a.id, 'no_show')}
                          >
                            No-show
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
