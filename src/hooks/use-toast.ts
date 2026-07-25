"use client";

import { useCallback, useEffect, useState } from "react";

const TOAST_LIMIT = 5;
const TOAST_REMOVE_DELAY = 5000;

export type ToastVariant = "default" | "success" | "destructive" | "warning";

export interface Toast {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

type ToastInput = Omit<Toast, "id">;

interface ToastState {
  toasts: Toast[];
}

const listeners = new Set<(state: ToastState) => void>();
let memoryState: ToastState = { toasts: [] };
const dismissTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

function dispatch(state: ToastState) {
  memoryState = state;
  listeners.forEach((listener) => listener(state));
}

function genId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function addToRemoveQueue(toastId: string, duration: number) {
  if (dismissTimeouts.has(toastId)) return;

  const timeout = setTimeout(() => {
    dismissTimeouts.delete(toastId);
    dismiss(toastId);
  }, duration);

  dismissTimeouts.set(toastId, timeout);
}

export function toast(input: ToastInput) {
  const id = genId();
  const duration = input.duration ?? TOAST_REMOVE_DELAY;

  const newToast: Toast = { ...input, id };

  dispatch({
    toasts: [newToast, ...memoryState.toasts].slice(0, TOAST_LIMIT),
  });

  addToRemoveQueue(id, duration);

  return {
    id,
    dismiss: () => dismiss(id),
    update: (props: Partial<ToastInput>) =>
      dispatch({
        toasts: memoryState.toasts.map((t) =>
          t.id === id ? { ...t, ...props } : t
        ),
      }),
  };
}

export function dismiss(toastId?: string) {
  if (toastId) {
    const timeout = dismissTimeouts.get(toastId);
    if (timeout) {
      clearTimeout(timeout);
      dismissTimeouts.delete(toastId);
    }
    dispatch({
      toasts: memoryState.toasts.filter((t) => t.id !== toastId),
    });
    return;
  }

  dismissTimeouts.forEach((timeout) => clearTimeout(timeout));
  dismissTimeouts.clear();
  dispatch({ toasts: [] });
}

export function useToast() {
  const [state, setState] = useState<ToastState>(memoryState);

  useEffect(() => {
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  const toastFn = useCallback((input: ToastInput) => toast(input), []);

  return {
    ...state,
    toast: toastFn,
    dismiss,
  };
}
