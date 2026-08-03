import { Contact } from '@/components/sections/contact';
import { Hero } from '@/components/sections/hero';
import { Navbar } from '@/components/navbar';
import { About } from '@/components/sections/about';
import { Technologies } from '@/components/sections/technologies';
import { Projects } from '@/components/sections/projects';
import { Services } from '@/components/sections/services';
import { Differentials } from '@/components/sections/differentials';
import { Process } from '@/components/sections/process';
import { Footer } from '@/components/footer';
import { BackToTop } from '@/components/back-to-top';
export default function Home() { return <main><Navbar /><Hero /><About /><Technologies /><Projects /><Services /><Differentials /><Process /><Contact /><Footer /><BackToTop /></main>; }
