import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
export const metadata: Metadata = { title: 'Anthony Biffi | Desenvolvedor Full Stack', description: 'Sistemas web, APIs e dashboards que transformam processos em resultados para empresas.', keywords: ['desenvolvedor full stack', 'Next.js', 'sistemas personalizados', 'dashboard'], openGraph: { title: 'Anthony Biffi | Desenvolvedor Full Stack', description: 'Tecnologia sob medida para empresas que querem crescer.', type: 'website', locale: 'pt_BR' }, robots: { index: true, follow: true } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR" className="scroll-smooth"><body className={`${inter.variable} bg-zinc-950 font-sans text-zinc-50 antialiased`}>{children}<Analytics /></body></html>; }
