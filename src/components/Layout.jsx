import { Outlet } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import SplashScreen from './SplashScreen';
import Header from './Header';
import Sidebar from './Sidebar';
import AuthModal from './AuthModal';
import AIChat from './AIChat';
import SurpriseMe from './SurpriseMe';
import CompareSidebar from './CompareSidebar';
import ToastContainer from './ToastContainer';
import OfflineBar from './OfflineBar';
import PWAInstallBanner from './PWAInstallBanner';
import MobileBottomNav from './MobileBottomNav';

export default function Layout() {
  const { sidebarCollapsed } = useApp();

  return (
    <>
      <SplashScreen />
      <OfflineBar />
      <Header />
      <div className="app-shell">
        <Sidebar />
        <main className={`main-content${sidebarCollapsed ? ' sidebar-collapsed' : ''}`} id="mainContent">
          <Outlet />
        </main>
      </div>
      <AuthModal />
      <AIChat />
      <SurpriseMe />
      <CompareSidebar />
      <ToastContainer />
      <PWAInstallBanner />
      <MobileBottomNav />
    </>
  );
}
