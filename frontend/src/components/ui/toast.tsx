"use client";
import toast, { Toaster as HotToaster } from "react-hot-toast";

export { toast };

export function Toaster() {
  return (
    <HotToaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: {
          borderRadius: "var(--radius-lg, 12px)",
          background: "var(--toast-bg, #fff)",
          color: "var(--toast-color, #333)",
          fontSize: "13px",
          boxShadow: "var(--shadow-float)",
          border: "1px solid var(--color-border-soft, #edf0f5)",
        },
      }}
    />
  );
}
