import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react';
import './NotificationPartenaire.css';

type TypeNotification = 'success' | 'error' | 'info';

type Props = {
  message: string;
  type?: TypeNotification;
  onDismiss: () => void;
};

const icons = {
  success: CheckCircle2,
  error: CircleAlert,
  info: Info,
};

export default function NotificationPartenaire({
  message,
  type = 'success',
  onDismiss,
}: Props) {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => onDismissRef.current(), 6000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  if (!message) return null;

  const Icon = icons[type];
  return createPortal(
    <div
      className={`partner-toast partner-toast--${type}`}
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <Icon className="partner-toast__icon" size={24} aria-hidden="true" />
      <p>{message}</p>
      <button type="button" aria-label="Fermer la notification" onClick={onDismiss}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}
