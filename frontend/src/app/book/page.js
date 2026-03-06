'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { format, addDays } from 'date-fns';
import { enUS } from 'date-fns/locale';

const API = process.env.NEXT_PUBLIC_API_URL || '';

export default function BookPage() {
  const [services, setServices] = useState([]);
  const [therapists, setTherapists] = useState([]);
  const [selectedService, setSelectedService] = useState('');
  const [selectedTherapist, setSelectedTherapist] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [reservedSlot, setReservedSlot] = useState(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    patient_name: '',
    patient_dob: '',
    relationship: '',
    notes: '',
  });

  useEffect(() => {
    fetch(`${API}/api/services`).then((r) => r.json()).then(setServices).catch(console.error);
    fetch(`${API}/api/therapists`).then((r) => r.json()).then(setTherapists).catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedTherapist || !date) {
      setSlots([]);
      return;
    }
    fetch(`${API}/api/appointments/slots?therapist_id=${selectedTherapist}&date=${date}`)
      .then((r) => r.json())
      .then((d) => setSlots(d.slots || []))
      .catch(() => setSlots([]));
  }, [selectedTherapist, date]);

  const dateOptions = [];
  for (let i = 0; i < 14; i++) {
    const d = addDays(new Date(), i);
    if (d.getDay() !== 0) {
      dateOptions.push({ value: format(d, 'yyyy-MM-dd'), label: format(d, 'EEE, MMM d', { locale: enUS }) });
    }
  }

  const handleReserveSlot = async (slot) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/appointments/reserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot_id: slot.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reservation failed');
      setSelectedSlot(slot);
      setReservedSlot(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSlot || !selectedService || !selectedTherapist) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_id: selectedSlot.id,
          service_id: selectedService,
          therapist_id: selectedTherapist,
          patient: form,
          notes: form.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed');
      setSuccess(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="container">
        <nav className="nav">
          <Link href="/">Home</Link>
          <Link href="/book">Book</Link>
        </nav>
        <div className="card" style={{ textAlign: 'center', maxWidth: 480, margin: '4rem auto' }}>
          <h2 style={{ color: 'var(--success)' }}>Booking confirmed</h2>
          <p>We&apos;ve sent a confirmation email to your inbox.</p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            The email includes an .ics calendar attachment you can add to your phone or calendar app.
          </p>
          <Link href="/book" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Book another
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <nav className="nav">
        <Link href="/">Home</Link>
        <Link href="/book">Book</Link>
      </nav>
      <h1>Book an appointment</h1>

      <div className="card">
        <h2>1. Service & therapist</h2>
        <div className="input-group">
          <label>Service</label>
          <select
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
          >
            <option value="">Select...</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.duration_minutes} min / ${(s.price_cents / 100).toFixed(0)})
              </option>
            ))}
          </select>
        </div>
        <div className="input-group">
          <label>Therapist</label>
          <select
            value={selectedTherapist}
            onChange={(e) => {
              setSelectedTherapist(e.target.value);
              setSelectedSlot(null);
              setReservedSlot(null);
            }}
          >
            <option value="">Select...</option>
            {therapists.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedTherapist && (
        <div className="card">
          <h2>2. Date & time</h2>
          <div className="input-group">
            <label>Date</label>
            <select value={date} onChange={(e) => {
              setDate(e.target.value);
              setSelectedSlot(null);
              setReservedSlot(null);
            }}>
              <option value="">Select...</option>
              {dateOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          {date && (
            <div className="input-group">
              <label>Time slot</label>
              <div className="slot-grid">
                {slots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    className={`slot-btn ${selectedSlot?.id === slot.id ? 'selected' : ''}`}
                    onClick={() => handleReserveSlot(slot)}
                    disabled={loading}
                  >
                    {new Date(slot.start_time).toLocaleTimeString('en-AU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </button>
                ))}
              </div>
              {reservedSlot && (
                <p style={{ color: 'var(--warning)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                  Slot reserved. Please complete your details within {Math.floor(reservedSlot.expires_in / 60)} minutes.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {selectedSlot && reservedSlot && (
        <form className="card" onSubmit={handleSubmit}>
          <h2>3. Your details</h2>
          <div className="input-group">
            <label>Your name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Booking contact name"
            />
          </div>
          <div className="input-group">
            <label>Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="input-group">
            <label>Phone *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="e.g. 0400000000"
            />
          </div>
          <div className="input-group">
            <label>Patient name (if booking for someone else)</label>
            <input
              value={form.patient_name}
              onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
              placeholder="e.g. child&apos;s name"
            />
          </div>
          <div className="input-group">
            <label>Relationship to patient</label>
            <input
              value={form.relationship}
              onChange={(e) => setForm({ ...form, relationship: e.target.value })}
              placeholder="e.g. parent, guardian"
            />
          </div>
          <div className="input-group">
            <label>Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          {error && <p style={{ color: '#f87171', marginBottom: '1rem' }}>{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Submitting...' : 'Confirm booking'}
          </button>
        </form>
      )}

      {!selectedTherapist && services.length === 0 && (
        <p style={{ color: 'var(--text-muted)' }}>Loading...</p>
      )}
    </div>
  );
}
