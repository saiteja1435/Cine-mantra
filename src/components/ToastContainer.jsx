import { useApp } from '../context/AppContext';

const COLORS = {
  info: '#3B82F6',
  success: '#10B981',
  error: '#EF4444',
  warn: '#F59E0B',
};

export default function ToastContainer() {
  const { toasts } = useApp();

  if (!toasts.length) return null;

  return (
    <div
      id="toastContainer"
      style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            padding: '0.65rem 1.1rem',
            borderRadius: '10px',
            background: COLORS[t.type] || COLORS.info,
            color: '#fff',
            fontSize: '0.82rem',
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            maxWidth: '280px',
            lineHeight: 1.4,
          }}
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}
