import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BusinessApp } from './business/BusinessApp';
import { CustomerApp } from './CustomerApp';
import { isBusinessPortalUrl } from './utils/tenantStore';
import './styles.css';

function RootRouter() {
  const [isBusiness, setIsBusiness] = useState<boolean>(() => isBusinessPortalUrl());

  useEffect(() => {
    const syncRoute = () => setIsBusiness(isBusinessPortalUrl());
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  return isBusiness ? <BusinessApp /> : <CustomerApp />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
