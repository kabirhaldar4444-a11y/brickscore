import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Span Review — Global Infrastructure & Engineering Intelligence',
  description: 'Engineering decisions, contractor delivery roles, and verified community reviews across landmark infrastructure projects.',
  icons: { icon: '/assets/mark.svg' },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
