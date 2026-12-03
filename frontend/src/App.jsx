import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Navbar from './components/Navbar';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import EmiCalculator from './pages/EmiCalculator';
import Customers from './pages/Customers';
import Loans from './pages/Loans';
import LoanDue from './pages/LoanDue';
import Profile from './pages/Profile';
import Users from './pages/Users';
import ChangePassword from './pages/ChangePassword';
import PrivateRoute from './components/PrivateRoute';

function App() {
  const location = useLocation();
  const { t } = useTranslation();
  const isPublicLanding = location.pathname === '/' && !localStorage.getItem('token');

  if (isPublicLanding) return <Landing />;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Top Main Header */}
      <div className="bg-gradient-to-r from-primary-900 via-primary-800 to-indigo-950 text-white py-3 px-4 shadow-lg z-50 border-b border-primary-700/30">
        <div className="container mx-auto flex justify-center items-center gap-3 text-center">
          <img
            src="/sri-lakshmi-narayana.jpeg"
            alt=""
            aria-hidden="true"
            className="h-10 w-10 rounded-full object-cover shadow-md"
          />
          <h1 className="text-xl md:text-3xl font-extrabold tracking-tight drop-shadow-sm">
            {t('appName')}
          </h1>
        </div>
      </div>
      <Navbar />
      <main className="flex-grow container mx-auto px-4 py-2 sm:py-3">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          
          <Route element={<PrivateRoute allowedRoles={['admin', 'staff', 'viewer']} />}>
            <Route path="/dashboard" element={<PrivateRoute allowedRoles={['admin', 'staff', 'viewer']} />}>
              <Route index element={<Dashboard />} />
            </Route>
            <Route path="/emi-calculator" element={<EmiCalculator />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/loans" element={<Loans />} />
            <Route path="/loans/:id/ledger" element={<LoanDue />} />
            <Route element={<PrivateRoute allowedRoles={['admin', 'staff']} />}>
              <Route path="/users" element={<Users />} />
            </Route>
            <Route path="/profile" element={<Profile />} />
            <Route path="/change-password" element={<PrivateRoute allowedRoles={['admin', 'staff', 'viewer']} />}>
              <Route index element={<ChangePassword />} />
            </Route>
          </Route>

          {/* Catch-all route to handle 404s within the app */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
