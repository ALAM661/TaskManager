import { router } from '@inertiajs/react';
import { LoaderCircle, ShieldAlert, Trash2, X } from 'lucide-react';
import { useState } from 'react';

export default function ConfirmUserDeleteModal({ user, onClose, onDeleted }) {
    const [processing, setProcessing] = useState(false);

    if (!user) return null;

    const confirmDelete = () => {
        setProcessing(true);
        router.delete(route('admin.users.destroy', user.id), {
            preserveScroll: true,
            onSuccess: () => {
                onDeleted?.(user);
                onClose();
            },
            onFinish: () => setProcessing(false),
        });
    };

    return <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !processing) onClose(); }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title" aria-describedby="delete-user-description" className="my-auto w-full max-w-md overflow-hidden rounded-3xl border border-white/70 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,.5)]">
            <div className="p-6 sm:p-7">
                <div className="mb-5 flex items-start justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100"><Trash2 size={22} strokeWidth={2.2} /></span><button type="button" aria-label="Fermer la fenêtre" disabled={processing} onClick={onClose} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"><X size={18} /></button></div>
                <h2 id="delete-user-title" className="text-xl font-bold tracking-tight text-[#0C204D]">Supprimer ce compte ?</h2>
                <p id="delete-user-description" className="mt-2 text-sm leading-6 text-slate-500">Le compte de <span className="font-semibold text-slate-700">{user.name}</span> sera supprimé définitivement et ne pourra pas être restauré. Ses projets, tâches et son historique de réalisation seront conservés comme archives.</p>
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-3 text-xs leading-5 text-amber-800"><ShieldAlert size={16} className="mt-0.5 shrink-0" /><span>L’accès au compte sera bloqué et sa fiche retirée immédiatement.</span></div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:justify-end sm:px-6"><button type="button" disabled={processing} onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">Annuler</button><button type="button" disabled={processing} onClick={confirmDelete} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-rose-200 transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-60">{processing ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}{processing ? 'Suppression…' : 'Supprimer le compte'}</button></div>
        </section>
    </div>;
}
