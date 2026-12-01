import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { LoadingFallback } from './components/common/LoadingFallback';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';

// Route-based code-splitting with React.lazy + Suspense
const LoginPage = lazy(() => import('./pages/LoginPage'));
const BoardPage = lazy(() => import('./pages/BoardPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const TeamActivityPage = lazy(() => import('./pages/TeamActivityPage'));

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
              <LoadingFallback label="Loading TaskSync..." />
            </div>
          }
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<Navigate to="/board" replace />} />
                <Route
                  path="/board"
                  element={
                    <Suspense fallback={<LoadingFallback label="Loading Kanban Board..." />}>
                      <BoardPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <Suspense fallback={<LoadingFallback label="Loading ApexCharts Analytics..." />}>
                      <AnalyticsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/team"
                  element={
                    <Suspense fallback={<LoadingFallback label="Loading Team Activity..." />}>
                      <TeamActivityPage />
                    </Suspense>
                  }
                />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/board" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;
