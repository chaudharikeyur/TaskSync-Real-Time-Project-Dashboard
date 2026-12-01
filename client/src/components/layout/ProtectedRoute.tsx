import React from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { RootState } from '../../store';
import { useGetMeQuery } from '../../store/apiSlice';
import { LoadingFallback } from '../common/LoadingFallback';

export const ProtectedRoute: React.FC = () => {
  const { token, user } = useSelector((s: RootState) => s.auth);
  const location = useLocation();

  const { isLoading, isError } = useGetMeQuery(undefined, {
    skip: !token,
  });

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <LoadingFallback label="Verifying JWT session..." />
      </div>
    );
  }

  if (isError) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};
