import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/red-hat-display';
import '@fontsource-variable/red-hat-mono';
import './globals.css';

const title = 'Brain · Gokul Nath Vina';
const description = 'An interactive 3D brain of the projects, skills and tools of Gokul Nath Vina, and how they all connect.';

export const metadata: Metadata = {
  metadataBase: new URL('https://brain.gnvspace.com'),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: { title, description, url: '/', siteName: 'gnvspace', type: 'website', images: [{ url: '/preview.jpg', width: 1200, height: 630, alt: 'A glowing 3D brain made of connected neurons' }] },
  twitter: { card: 'summary_large_image', title, description, images: ['/preview.jpg'] },
};
export const viewport: Viewport = { themeColor: '#04060e', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
