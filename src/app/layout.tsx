import './globals.css';
export const metadata = { title: 'Dave Trading AI', description: 'Professional market analysis terminal' };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
