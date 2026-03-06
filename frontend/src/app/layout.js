import './globals.css';

export const metadata = {
  title: 'Speech Therapy Booking',
  description: 'Book speech therapy appointments online',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
