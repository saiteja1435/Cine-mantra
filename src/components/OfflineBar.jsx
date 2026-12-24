import { useApp } from '../context/AppContext';

export default function OfflineBar() {
  const { isOnline, offlineBarVisible } = useApp();

  return (
    <div
      id="offlineBar"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 99999,
        padding: '0.45rem 1rem',
        textAlign: 'center',
        fontSize: '0.78rem',
        fontWeight: 700,
        transition: 'transform 0.3s ease',
        transform: offlineBarVisible ? 'translateY(0)' : 'translateY(-100%)',
        background: isOnline ? '#10B981' : '#EF4444',
        color: '#fff',
      }}
    >
      {isOnline ? '✅ Back online!' : '📡 No internet — showing cached content'}
    </div>
  );
}
