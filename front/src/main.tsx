import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import App from './App.jsx';
import { fetchDashboardData } from './features/client/api/clientApi.js';
import { fetchProfile } from './features/auth/api/profileApi.js';
import { workspacePreview } from './features/workspace/demoConfig';
import { getSessionToken } from './features/auth/sessionToken';
import './shared/hooks/useTheme';
import './shared/hooks/useMotionPreference';
import './styles.css';


const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
const isClientWorkspace =
  pathname === '/dashboard' ||
  pathname.startsWith('/dashboard/') ||
  pathname === '/client/overview';
const isPartnerWorkspace =
  pathname === '/partner' || pathname.startsWith('/partner/');
const token = getSessionToken();

if (!workspacePreview && token && (isClientWorkspace || isPartnerWorkspace)) {
  void fetchProfile(token).catch(() => {});
  if (isClientWorkspace) void fetchDashboardData().catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
);
