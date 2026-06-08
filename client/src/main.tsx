import { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { MerchantApp } from './portals/MerchantApp';
import { AdminApp } from './portals/AdminApp';
import './index.css';

// One Vite app hosts three portals, selected by URL hash:
//   (default)   → Customer mobile app
//   #merchant   → Merchant / Business portal
//   #admin      → Admin / Operations dashboard
function Root() {
  const [hash, setHash] = useState(typeof window !== 'undefined' ? window.location.hash : '');
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (hash.startsWith('#merchant')) return <MerchantApp />;
  if (hash.startsWith('#admin')) return <AdminApp />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Root />);
