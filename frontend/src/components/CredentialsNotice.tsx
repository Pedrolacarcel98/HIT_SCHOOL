import { useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type CredentialIssue = { id: string; warning: string };

export const EmailCredentialsHint = ({ active }: { active: boolean }) => (
  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
    {active
      ? 'Si cambias el correo, será el nuevo usuario de acceso y se enviará una nueva contraseña temporal a esa dirección. La clave anterior se sustituye solo tras un envío correcto.'
      : 'El correo será el usuario de acceso. Mientras la cuenta no esté de alta, editarlo no envía credenciales ni cambia su contraseña.'}
  </p>
);

const CredentialsNotice = ({ endpoint, warning, onSent, disabled = false, onSendingChange }: {
  endpoint: string;
  warning?: string;
  onSent?: () => void;
  disabled?: boolean;
  onSendingChange?: (sending: boolean) => void;
}) => {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const resend = async () => {
    if (sending || disabled || !window.confirm('Se enviará una nueva contraseña temporal al correo guardado de esta cuenta. Si el envío se completa, sustituirá la contraseña anterior. ¿Continuar?')) return;
    setSending(true);
    onSendingChange?.(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'No se pudo completar el envío. Revisa la dirección y reintenta; si persiste, contacta con soporte.');
        return;
      }
      setSuccess('Credenciales enviadas. Para iniciar sesión, utiliza el correo actual y la nueva contraseña temporal.');
      onSent?.();
    } catch (error) {
      console.error('Error al reenviar credenciales:', error);
      setError('Error de conexión. No se pudo confirmar el envío de credenciales. Reintenta o contacta con soporte.');
    } finally {
      setSending(false);
      onSendingChange?.(false);
    }
  };

  return (
    <div role={error || warning ? 'alert' : undefined} style={{ margin: '1rem 0', padding: '1rem', border: '1px solid var(--border)', borderRadius: 8, overflowWrap: 'anywhere' }}>
      {(error || warning) && <p style={{ color: '#92400e', marginTop: 0 }}>{error || warning}</p>}
      {success && <p role="status" style={{ color: 'var(--primary)', marginTop: 0 }}>{success}</p>}
      <button type="button" className="btn-primary" disabled={sending || disabled} onClick={resend}>
        {sending ? 'Enviando...' : warning ? 'Reintentar envío' : 'Reenviar credenciales'}
      </button>
    </div>
  );
};

export default CredentialsNotice;
