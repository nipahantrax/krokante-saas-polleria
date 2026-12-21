import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BusinessApp } from './business/BusinessApp';
import { CustomerApp } from './CustomerApp';
import { AppRouteView, getRouteView } from './utils/tenantStore';
import './styles.css';

function RootRouter() {
  const [routeView, setRouteView] = useState<AppRouteView>(() => getRouteView());

  useEffect(() => {
    const syncRoute = () => setRouteView(getRouteView());
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  return routeView === 'customer' ? (
    <CustomerApp />
  ) : (
    <BusinessApp routeView={routeView} />
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>
);
