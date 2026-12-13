import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { Textarea } from './Fields';

interface Props {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary' | 'success';
  loading?: boolean;
  /** Ask for a written reason; it is passed to onConfirm. */
  askReason?: { label: string; required?: boolean; maxLength?: number; placeholder?: string };
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, tone = 'danger', loading, askReason, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const blocked = !!askReason?.required && reason.trim().length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone} loading={loading} disabled={blocked} onClick={() => onConfirm(reason.trim())}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-body">
        <div>{message}</div>
        {askReason && (
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink">
              {askReason.label}
              {askReason.required ? ' (required)' : ' (optional)'}
            </span>
            <Textarea value={reason} maxLength={askReason.maxLength ?? 500} placeholder={askReason.placeholder} onChange={(e) => setReason(e.target.value)} />
          </div>
        )}
      </div>
    </Modal>
  );
}
