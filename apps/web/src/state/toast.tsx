import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";

type Kind = "success" | "error" | "info" | "warning";
type Toast = { id: number; kind: Kind; text: string };
type ToastCtx = { toast: (text: string, kind?: Kind) => void };

const Ctx = createContext<ToastCtx>(null as unknown as ToastCtx);
export const useToast = () => useContext(Ctx);

const ICON: Record<Kind, React.ReactNode> = {
  success: <CheckCircle2 size={17} />,
  error: <XCircle size={17} />,
  warning: <AlertTriangle size={17} />,
  info: <Info size={17} />,
};

let seq = 0;
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const toast = useCallback((text: string, kind: Kind = "success") => {
    const id = ++seq;
    setItems((xs) => [...xs, { id, kind, text }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div className="toasts">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {ICON[t.kind]}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
