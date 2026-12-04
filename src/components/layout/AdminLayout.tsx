import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AdminHeader } from './AdminHeader';
import { AdminSidebar } from './AdminSidebar';

export const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#f6fbf6] via-[#f0f5f0] to-[#eaefea]">
      <div className="no-print flex">
        <AdminSidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="no-print">
          <AdminHeader onToggleMobileMenu={() => setMobileOpen((v) => !v)} />
        </div>
        <main className="flex-1 px-3 sm:px-4 lg:p-6 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-w-7xl w-full mx-auto">
          <div key={location.pathname} className="animate-fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
