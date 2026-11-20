import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { PageTransition } from './components/PageTransition';
import { SiteNotice } from './components/SiteNotice';
import { sites } from './data/sites';

export default function App() {
  const siteId = new URLSearchParams(window.location.search).get('site');
  const site = sites.find(entry => entry.id === siteId);
  if (site?.status === 'planned') return <SiteNotice site={site} />;

  return (
    <>
      <Navbar />
      <main>
        <Hero />
      </main>
      <PageTransition />
    </>
  );
}
