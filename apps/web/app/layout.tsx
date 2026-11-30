import './globals.css';
export const metadata = { title: 'CollabSpace', description: 'Real-time team workspace' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}</body></html>;
}
