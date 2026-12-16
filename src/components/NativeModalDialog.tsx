import { useEffect, useRef, type ReactNode } from 'react';

interface NativeModalDialogProps {
  open?: boolean;
  labelledBy: string;
  onClose: () => void;
  dismissible?: boolean;
  panelClassName?: string;
  alignBottomOnMobile?: boolean;
  children: ReactNode;
}

export function NativeModalDialog({
  open = true,
  labelledBy,
  onClose,
  dismissible = true,
  panelClassName = '',
  alignBottomOnMobile = true,
  children,
}: NativeModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (e: Event) => {
      if (!dismissible) {
        e.preventDefault();
      }
    };

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    // Safari fallback for closedby="any" light dismiss (press & release outside dialog rect)
    let cleanupBackdrop: (() => void) | undefined;
    if (dismissible && typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupBackdrop = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      cleanupBackdrop?.();
    };
  }, [dismissible]);

  const positionClass = alignBottomOnMobile
    ? 'm-0 mt-auto sm:m-auto w-full sm:w-[calc(100%-2rem)]'
    : 'm-auto w-[calc(100%-2rem)]';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      {...({ closedby: dismissible ? 'any' : 'none' } as Record<string, string>)}
      className={`native-modal ${positionClass} ${panelClassName}`}
    >
      {children}
    </dialog>
  );
}
