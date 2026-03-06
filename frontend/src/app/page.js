import Link from 'next/link';

export default function Home() {
  return (
    <div className="container">
      <nav className="nav">
        <Link href="/">Home</Link>
        <Link href="/book">Book</Link>
        <Link href="/dashboard">Therapist Dashboard</Link>
      </nav>
      <div style={{ textAlign: 'center', padding: '4rem 0' }}>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>
          Speech Therapy Booking
        </h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
          Book professional speech therapy appointments online
        </p>
        <Link href="/book" className="btn btn-primary">
          Book an appointment
        </Link>
      </div>
    </div>
  );
}
