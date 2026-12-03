"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  X,
  Loader2,
} from "lucide-react";
import { useElderlyMode } from "@/context/ElderlyModeContext";

export interface ConfirmDialogInputConfig {
  label: string;
  placeholder?: string;
  defaultValue?: string;
  inputMode?: "text" | "numeric";
  maxLength?: number;
  required?: boolean;
}

export interface ConfirmDialogConfig {
  title: string;
  description: string;
  detail?: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: "approve" | "danger" | "warning";
  input?: ConfirmDialogInputConfig;
  onConfirm: (inputValue: string) => Promise<void> | void;
}

interface ConfirmDialogProps {
  config: ConfirmDialogConfig | null;
  onClose: () => void;
}

export function ConfirmDialog({ config, onClose }: ConfirmDialogProps) {
  const { elderlyMode } = useElderlyMode();
  const [inputVal, setInputVal] = useState("");
  const [inputErr, setInputErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (config) {
      setInputVal(config.input?.defaultValue ?? "");
      setInputErr(null);
      setSubmitting(false);
    }
  }, [config]);

  const handleConfirmClick = async () => {
    if (!config || submitting) return;
    if (config.input?.required && !inputVal.trim()) {
      setInputErr("Mohon lengkapi kolom ini terlebih dahulu.");
      return;
    }
    if (
      config.input?.inputMode === "numeric" &&
      config.input.maxLength === 6 &&
      !/^\d{6}$/.test(inputVal.trim())
    ) {
      setInputErr("PIN harus terdiri dari tepat 6 angka.");
      return;
    }

    setInputErr(null);
    setSubmitting(true);
    try {
      await config.onConfirm(inputVal.trim());
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const variant = config?.variant ?? "approve";

  const iconBoxCls =
    variant === "danger"
      ? "bg-[#FEE2E2] text-[#B91C1C]"
      : variant === "warning"
      ? "bg-[#FEF3C7] text-[#B45309]"
      : "bg-[#DCFCE7] text-[#15803D]";

  const confirmBtnCls =
    variant === "danger"
      ? "bg-[#DC2626] hover:bg-[#B91C1C] text-white border-[#991B1B]"
      : variant === "warning"
      ? "bg-[#D97706] hover:bg-[#B45309] text-white border-[#92400E]"
      : "bg-[#16A34A] hover:bg-[#15803D] text-white border-[#166534]";

  const Icon =
    variant === "danger"
      ? AlertTriangle
      : variant === "warning"
      ? ShieldAlert
      : CheckCircle2;

  return (
    <AnimatePresence>
      {config && (
        <motion.div
          initial={elderlyMode ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={elderlyMode ? undefined : { opacity: 0 }}
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => {
            if (!submitting) onClose();
          }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            initial={elderlyMode ? false : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={elderlyMode ? undefined : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-[#FFFBF7] border-2 border-[#EADAD0] shadow-2xl p-5 sm:p-6 space-y-4"
          >
            {/* Header Dialog */}
            <div className="flex items-start gap-3.5">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBoxCls}`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="confirm-dialog-title"
                  className="text-lg font-black text-[#1E1B18] leading-snug"
                >
                  {config.title}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-[#5C534B] mt-1 leading-relaxed">
                  {config.description}
                </p>
              </div>
            </div>

            {/* Kotak Detail Ringkas agar Tidak Salah Orang/Data */}
            {config.detail && (
              <div className="rounded-2xl bg-white border-2 border-[#EFE2D8] px-4 py-3 text-xs sm:text-sm font-extrabold text-[#1E1B18] leading-relaxed">
                {config.detail}
              </div>
            )}

            {/* Input Opsional (Alasan Penolakan / Reset PIN) */}
            {config.input && (
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-[#1E1B18]">
                  {config.input.label}
                </label>
                <input
                  type="text"
                  inputMode={config.input.inputMode ?? "text"}
                  maxLength={config.input.maxLength}
                  placeholder={config.input.placeholder}
                  value={inputVal}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setInputVal(
                      config.input?.inputMode === "numeric"
                        ? raw.replace(/\D/g, "")
                        : raw
                    );
                    setInputErr(null);
                  }}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border-2 border-[#E6D5C8] bg-white text-sm font-bold text-[#1E1B18] focus:outline-none focus:border-[#CE1F26]"
                />
                {inputErr && (
                  <p className="text-xs font-extrabold text-[#B91C1C]">
                    {inputErr}
                  </p>
                )}
              </div>
            )}

            {/* Tombol Aksi Simetris 2 Kolom */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[48px] px-4 rounded-2xl border-2 border-[#E6D5C8] bg-white hover:bg-[#FAF2EC] text-sm font-black text-[#5C534B] transition disabled:opacity-50"
              >
                {config.cancelLabel ?? "Batal"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmClick}
                className={`min-h-[48px] px-4 rounded-2xl border-2 text-sm font-black inline-flex items-center justify-center gap-2 transition disabled:opacity-60 ${confirmBtnCls}`}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? "Memproses..." : config.confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface ActionToastState {
  type: "success" | "rejected" | "error";
  title: string;
  message?: string;
}

interface ActionToastProps {
  toast: ActionToastState | null;
  onClose: () => void;
}

export function ActionToast({ toast, onClose }: ActionToastProps) {
  const { elderlyMode } = useElderlyMode();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={elderlyMode ? false : { opacity: 0, y: -18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={elderlyMode ? undefined : { opacity: 0, y: -14, scale: 0.96 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-2rem)] max-w-md"
        >
          <div
            className={`rounded-2xl border-2 shadow-xl px-4 py-3.5 flex items-start gap-3 ${
              toast.type === "success"
                ? "bg-[#ECFDF3] border-[#4ADE80] text-[#14532D]"
                : toast.type === "rejected"
                ? "bg-[#FFFBEB] border-[#FBBF24] text-[#78350F]"
                : "bg-[#FEF2F2] border-[#F87171] text-[#991B1B]"
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {toast.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
              ) : toast.type === "rejected" ? (
                <XCircle className="w-5 h-5 text-[#D97706]" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black leading-snug">{toast.title}</p>
              {toast.message && (
                <p className="text-xs font-bold opacity-90 mt-0.5 leading-snug">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
