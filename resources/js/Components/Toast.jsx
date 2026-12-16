import { CheckCircle2, X } from 'lucide-react';
import { useEffect } from 'react';

export default function Toast({ message, onClose }) {
    useEffect(() => {
        if (!message) return undefined;
        const timer = window.setTimeout(onClose, 4000);
        return () => window.clearTimeout(timer);
    }, [message, onClose]);

    if (!message) return null;

    return <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] flex max-w-[calc(100vw-2.5rem)] items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-4 py-3.5 text-sm font-medium text-slate-700 shadow-[0_16px_45px_-16px_rgba(15,23,42,.35)]">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={19} /></span>
        <span className="pr-2">{message}</span>
        <button type="button" aria-label="Fermer la notification" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X size={16} /></button>
    </div>;
}
