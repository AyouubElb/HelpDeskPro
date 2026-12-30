import { useEffect, useRef } from 'react';
import { getErrorMessage } from '../lib/api/client';

interface ConfirmDialogProps {
  title: string;
  text: string;
  keepLabel: string;
  confirmLabel: string;
  pending?: boolean;
  error?: unknown;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmDialog({
  title,
  text,
  keepLabel,
  confirmLabel,
  pending = false,
  error = null,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      className="dialog"
    >
      <h2
        id="confirm-title"
        className="border-b-[1.5px] border-main px-5 py-4 font-mono text-base leading-snug font-semibold"
      >
        {title}
      </h2>
      <p id="confirm-text" className="px-5 pt-4 text-[13.5px]">
        {text}
      </p>
      {error !== null && (
        <p role="alert" className="inline-err mx-5 mt-3">
          {getErrorMessage(error)}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 px-5 pt-[18px] pb-5">
        <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>
          {keepLabel}
        </button>
        <button type="button" className="btn btn-danger-fill" disabled={pending} onClick={onConfirm}>
          {pending && <span aria-hidden="true" className="spin" />}
          {pending ? 'Suppression en cours' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
