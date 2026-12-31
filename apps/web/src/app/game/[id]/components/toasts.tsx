'use client';

import * as stylex from '@stylexjs/stylex';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';

import {
  color,
  fontSize,
  fontWeight,
  radius,
  shadow,
  space,
} from '@/styles/tokens.stylex.ts';

export type ToastTone = 'success' | 'error' | 'info';
export type ConnectionBannerState =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'error';

export interface ToastMessage {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
}

export type ToastInput = Omit<ToastMessage, 'id'> & { id?: string };

export function useToastQueue() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const success = toasts.find((toast) => toast.tone === 'success');
  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const pushToast = useCallback((toast: ToastInput) => {
    const id =
      toast.id ??
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`);
    const message = { ...toast, id };
    setToasts((current) => [
      message,
      ...current.filter(
        (item) =>
          !(item.tone === 'success' && toast.tone === 'success') &&
          !(
            item.tone === 'error' &&
            toast.tone === 'error' &&
            item.title === toast.title &&
            item.detail === toast.detail
          ),
      ),
    ]);
    return id;
  }, []);
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => dismissToast(success.id), 5000);
    return () => window.clearTimeout(timer);
  }, [success, dismissToast]);

  return { toasts, success, pushToast, dismissToast };
}

export interface ToastViewportProps {
  toasts: readonly ToastMessage[];
  onDismiss: (id: string) => void;
}

const styles = stylex.create({
  announcement: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
  },
  viewport: {
    marginInline: 'auto',
    display: 'flex',
    width: '100%',
    maxWidth: '32rem',
    maxHeight: '44px',
    overflowAnchor: 'none',
    overflowY: 'auto',
    flexDirection: 'column',
    gap: space.xxs,
  },
  toast: {
    flexShrink: 0,
    borderRadius: radius.md,
    paddingInlineStart: space.sm,
    color: color.textOnDark,
  },
  connection: {
    width: '7.25rem',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: color.gold,
  },
  confirmation: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
    width: '7.25rem',
    minHeight: '44px',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: color.gold,
    cursor: 'pointer',
    outlineColor: color.gold,
    outlineOffset: '-2px',
  },
  toastError: {
    backgroundColor: color.danger,
    color: color.dangerText,
  },
  toastInfo: {
    backgroundColor: color.slate,
  },
  toastRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
    overflowWrap: 'anywhere',
    lineHeight: 1.2,
  },
  toastTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.black,
  },
  toastDetail: {
    marginBlockStart: space.xxs,
    fontSize: fontSize.xs,
  },
  dismiss: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    minWidth: '44px',
    minHeight: '44px',
    color: 'inherit',
    fontSize: fontSize.sm,
    fontWeight: fontWeight.black,
    cursor: 'pointer',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: { default: '0', ':focus-visible': '2px' },
    outlineColor: 'currentColor',
    outlineOffset: '-3px',
  },
  banner: {
    width: '100%',
    paddingInline: space.lg,
    paddingBlock: space.md,
    textAlign: 'center',
    backgroundColor: color.slate,
    color: color.textOnDark,
    boxShadow: shadow.lg,
  },
  bannerTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  bannerDetail: {
    marginBlockStart: space.xxs,
    fontSize: fontSize.xs,
    color: 'rgba(255,255,255,0.7)',
  },
});

const TONE_STYLE = {
  error: stylex.props(styles.toast, styles.toastError),
  info: stylex.props(styles.toast, styles.toastInfo),
};

// The short confirmation takes the wordmark's place, leaving the turn,
// timer and last cards visible. The persistent live region announces it.
export function ToastConfirmation({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Dismiss notification: ${toast.title}`}
      onClick={() => onDismiss(toast.id)}
      {...stylex.props(styles.confirmation)}
    >
      <span aria-hidden>{toast.title}</span>
      <span aria-hidden>×</span>
    </button>
  );
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  return (
    <div {...stylex.props(styles.viewport)}>
      <div
        aria-live="polite"
        aria-relevant="additions text"
        {...stylex.props(styles.announcement)}
      >
        {toasts.map((toast) => (
          <div key={toast.id}>
            {toast.title} {toast.detail}
          </div>
        ))}
      </div>

      {toasts.map((toast) =>
        toast.tone === 'success' ? null : (
          <div
            key={toast.id}
            className={TONE_STYLE[toast.tone].className}
            style={TONE_STYLE[toast.tone].style}
          >
            <div {...stylex.props(styles.toastRow)}>
              <div aria-hidden>
                <p {...stylex.props(styles.toastTitle)}>{toast.title}</p>
                {toast.detail ? (
                  <p {...stylex.props(styles.toastDetail)}>{toast.detail}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label={`Dismiss notification: ${toast.title}${toast.detail ? `. ${toast.detail}` : ''}`}
                onClick={() => onDismiss(toast.id)}
                {...stylex.props(styles.dismiss)}
              >
                ×
              </button>
            </div>
          </div>
        ),
      )}
    </div>
  );
}

export function ConnectionBanner({
  state,
  compact = false,
}: {
  state: ConnectionBannerState;
  compact?: boolean;
}) {
  if (state === 'live') return null;
  const title =
    state === 'error' ? 'Connection interrupted' : 'Reconnecting...';
  if (compact)
    return (
      <span role="alert" {...stylex.props(styles.connection)}>
        {title}
      </span>
    );
  const banner = stylex.props(styles.banner);
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.16 }}
        className={banner.className}
        style={banner.style}
      >
        <p {...stylex.props(styles.bannerTitle)}>{title}</p>
        <p {...stylex.props(styles.bannerDetail)}>
          Your game state will resume from the server stream.
        </p>
      </motion.div>
    </AnimatePresence>
  );
}
