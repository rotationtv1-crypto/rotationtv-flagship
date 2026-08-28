import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RotationTV - Live Streaming Platform',
  description: 'Go live, send gifts, battle creators. The next generation live streaming platform.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-black text-white min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
