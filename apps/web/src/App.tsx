import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from '@components/layout/AppLayout';
import { PrivateRoute } from '@components/auth/PrivateRoute';
import { DashboardPage } from '@pages/DashboardPage';
import { QuoteEditorPage } from '@pages/QuoteEditorPage';
import { ClientsPage } from '@pages/ClientsPage';
import { PdfPreviewPage } from '@pages/PdfPreviewPage';
import { SettingsPage } from '@pages/SettingsPage';
import { ProfilePage } from '@pages/ProfilePage';
import { QuotesPage } from '@pages/QuotesPage';
import { LoginPage } from '@pages/LoginPage';
import { useAuthStore } from '@lib/store/authStore';

export default function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<PrivateRoute isAuthenticated={isAuthenticated} />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/quotes" element={<QuotesPage />} />
          <Route path="/quote" element={<QuoteEditorPage />} />
          <Route path="/quote/:id" element={<QuoteEditorPage />} />
          <Route path="/clients" element={<ClientsPage />} />
          <Route path="/preview/:id" element={<PdfPreviewPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/drive" element={<Navigate to="/settings" replace />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
