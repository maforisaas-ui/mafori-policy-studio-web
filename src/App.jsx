import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AppLayout from '@/components/layout/AppLayout';
import Dashboard from '@/pages/Dashboard';
import Clients from '@/pages/Clients';
import ClientProfile from '@/pages/ClientProfile';
import Reports from '@/pages/Reports';
import ImportAstute from '@/pages/ImportAstute';
import SimplifiedReport from '@/pages/SimplifiedReport.jsx';
import SendReport from '@/pages/SendReport.jsx';
import DesktopApp from '@/pages/DesktopApp.jsx';
import ExtensionPage from '@/pages/ExtensionPage.jsx';
import SettingsPage from '@/pages/SettingsPage';
import LOAPage from '@/pages/LOAPage';
import DocumentsPage from '@/pages/DocumentsPage';
import SystemReports from '@/pages/SystemReports.jsx';
import ImportFromBookmarklet from '@/pages/ImportFromBookmarklet';
import AnalyticsDashboard from '@/pages/AnalyticsDashboard';
import TasksPage from '@/pages/TasksPage';
import CRMPage from '@/pages/CRMPage.jsx';
import ProjectReport from '@/pages/ProjectReport';
import CVBuilder from '@/pages/CVBuilder';
import InboxPage from '@/pages/InboxPage';
import LOASigningPage from '@/pages/LOASigningPage';
import SecureDocViewer from '@/pages/SecureDocViewer';
import SecurityProvider from '@/lib/SecurityProvider';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <SecurityProvider>
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/clients/:id" element={<ClientProfile />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/import" element={<ImportAstute />} />
        <Route path="/import-handler" element={<ImportFromBookmarklet />} />
        <Route path="/simplified" element={<SimplifiedReport />} />
        <Route path="/send" element={<SendReport />} />
        <Route path="/desktop" element={<DesktopApp />} />
        <Route path="/extension" element={<ExtensionPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/loa" element={<LOAPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/system-reports" element={<SystemReports />} />
        <Route path="/analytics" element={<AnalyticsDashboard />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/crm" element={<CRMPage />} />
        <Route path="/inbox" element={<InboxPage />} />
        <Route path="/project-report" element={<ProjectReport />} />
        <Route path="/cv" element={<CVBuilder />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </SecurityProvider>
  );
};


function AppRouter() {
  const isLoaSigning = window.location.pathname === '/loa-signing';

  const isSecureDoc = window.location.pathname === '/secure-doc';
  if (isSecureDoc) {
    return (
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="/secure-doc" element={<SecureDocViewer />} />
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    );
  }

  if (isLoaSigning) {
    return (
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="/loa-signing" element={<LOASigningPage />} />
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    );
  }

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="*" element={<AuthenticatedApp />} />
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

function App() {
  return <AppRouter />;
}

export default App