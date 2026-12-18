import { router } from '@inertiajs/react';
import { AlertTriangle, LoaderCircle, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export default function ConfirmDeleteModal({ task, projectName, className = '', iconSize = 15, onDeleted }) {
    const [open, setOpen] = useState(false);
    const [processing, setProcessing] = useState(false);
    const cancelRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;

        const closeOnEscape = (event) => {
            if (event.key === 'Escape' && !processing) setOpen(false);
        };
        document.addEventListener('keydown', closeOnEscape);
        cancelRef.current?.focus();

        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [open, processing]);

    const confirmDelete = () => {
        setProcessing(true);
        router.delete(route('tasks.destroy', task.id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                setOpen(false);
                window.dispatchEvent(new Event('task-deadline-notifications:refresh'));
                onDeleted?.(task);
            },
            onFinish: () => setProcessing(false),
        });
    };

    const resolvedProjectName = projectName ?? task.project?.name ?? 'Sans projet';

    return <>
        <button type="button" title="Supprimer" aria-label={`Supprimer ${task.title}`} onClick={() => setOpen(true)} className={className}>
            <Trash2 size={iconSize} />
        </button>
        {open && <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !processing) setOpen(false); }}>
            <section role="alertdialog" aria-modal="true" aria-labelledby={`delete-task-title-${task.id}`} aria-describedby={`delete-task-description-${task.id}`} className="my-auto w-full max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,.5)]">
                <div className="p-6 sm:p-7">
                    <div className="mb-5 flex items-start justify-between">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100"><Trash2 size={22} strokeWidth={2.2} /></span>
                        <button type="button" aria-label="Fermer la fenêtre" disabled={processing} onClick={() => setOpen(false)} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"><X size={18} /></button>
                    </div>
                    <h2 id={`delete-task-title-${task.id}`} className="text-xl font-bold tracking-tight text-[#0C204D]">Supprimer cette tâche ?</h2>
                    <p id={`delete-task-description-${task.id}`} className="mt-2 text-sm leading-6 text-slate-500">Cette tâche sera retirée de votre liste active, mais restera disponible dans l’historique et pourra être restaurée.</p>
                    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                        <p className="break-words text-sm font-semibold text-slate-800">{task.title}</p>
                        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500"><span className="font-medium text-slate-400">Projet</span><span className="truncate rounded-md bg-white px-2 py-1 text-slate-600 shadow-sm">{resolvedProjectName}</span></p>
                    </div>
                </div>
                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:justify-end sm:px-6">
                    <button ref={cancelRef} type="button" disabled={processing} onClick={() => setOpen(false)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">Annuler</button>
                    <button type="button" disabled={processing} onClick={confirmDelete} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-60">
                        {processing ? <LoaderCircle size={16} className="animate-spin" /> : <AlertTriangle size={16} />}
                        {processing ? 'Suppression…' : 'Supprimer la tâche'}
                    </button>
                </div>
            </section>
        </div>}
    </>;
}
