import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { hasValidAccessToken, restoreSession } from '../slnApiClient';

const PrivateRoute = ({ allowedRoles }) => {
  const [sessionState, setSessionState] = useState(() => (
    hasValidAccessToken() && localStorage.getItem('role') ? 'ready' : 'loading'
  ));
  let role = localStorage.getItem('role');

  if (role === 'owner') {
    role = 'admin';
    localStorage.setItem('role', role);
  }

  useEffect(() => {
    if (sessionState !== 'loading') return undefined;

    let active = true;
    restoreSession()
      .then(() => {
        if (active) setSessionState('ready');
      })
      .catch(() => {
        if (active) setSessionState('unauthenticated');
      });

    return () => {
      active = false;
    };
  }, [sessionState]);

  if (sessionState === 'loading') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <span className="text-slate-500">Restoring session...</span>
      </div>
    );
  }
  if (sessionState === 'unauthenticated') return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(role)) return <Navigate to="/login" replace />;

  return <Outlet />;
};

export default PrivateRoute;
