import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import { Archive, CheckCircle2, Filter, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';

const dateLabel = (value) => value ? new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function HistoryIndex({ tasks, projects, users = [], filters, isAdmin }) {
    const currentUserId = usePage().props.auth.user.id;
    const [criteria, setCriteria] = useState(filters);
    const showHistoryScope = (scope) => {
        const next = {
            ...criteria,
            user_id: scope === 'mine' ? currentUserId : '',
            project_id: '',
        };
        setCriteria(next);
        const params = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('history.index'), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const apply = (event) => {
        event.preventDefault();
        const params = Object.fromEntries(Object.entries(criteria).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('history.index'), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const clear = () => {
        const next = { date_from: '', date_to: '', user_id: '', project_id: '' };
        setCriteria(next);
        router.get(route('history.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };
    const restore = (task) => window.confirm(`Restaurer « ${task.title} » dans les tâches actives ?`) && router.patch(route('tasks.restore', task.id), {}, { preserveScroll: true });

    return <AuthenticatedLayout>
        <Head title="Historique" />
        <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Suivi des activités</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Historique</h1><p className="mt-2 text-sm text-slate-500">Tâches terminées et supprimées{isAdmin ? ' par les collaborateurs.' : '.'}</p></div>
        {isAdmin && <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm"><button onClick={() => showHistoryScope('mine')} className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${String(filters.user_id) === String(currentUserId) ? 'bg-[#0C204D] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>Mon historique</button><button onClick={() => showHistoryScope('all')} className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition ${!filters.user_id || String(filters.user_id) !== String(currentUserId) ? 'bg-[#0C204D] text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>Historique de l’équipe</button></div>}
        <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] sm:p-5"><form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(2,minmax(130px,1fr))_repeat(2,minmax(160px,1fr))_auto]">
            <label className="block text-[11px] font-semibold text-slate-500">Du<input type="date" value={criteria.date_from} onChange={(event) => setCriteria({ ...criteria, date_from: event.target.value })} className="form-control !py-2" /></label>
            <label className="block text-[11px] font-semibold text-slate-500">Au<input type="date" value={criteria.date_to} onChange={(event) => setCriteria({ ...criteria, date_to: event.target.value })} className="form-control !py-2" /></label>
            <label className="block text-[11px] font-semibold text-slate-500">Projet<select value={criteria.project_id} onChange={(event) => setCriteria({ ...criteria, project_id: event.target.value })} className="form-control !py-2"><option value="">Tous les projets</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            {isAdmin && <label className="block text-[11px] font-semibold text-slate-500">Collaborateur<select value={criteria.user_id} onChange={(event) => setCriteria({ ...criteria, user_id: event.target.value })} className="form-control !py-2"><option value="">Toute l’équipe</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name}{!user.is_active ? ' · Désactivé' : ''}</option>)}</select></label>}
            <div className="flex gap-2"><button className="inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C204D] px-4 text-xs font-semibold text-white hover:bg-[#173366]"><Filter size={15} /> Filtrer</button><button type="button" title="Effacer les filtres" onClick={clear} className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"><X size={16} /></button></div>
        </form></section>
        <p className="mb-4 text-xs text-slate-500"><span className="font-bold text-slate-700">{tasks.length}</span> entrée{tasks.length === 1 ? '' : 's'} dans l’historique</p>
        {tasks.length ? <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead><tr className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400"><th className="px-5 py-4">Tâche / description</th>{isAdmin && <th className="px-4 py-4">Collaborateur</th>}<th className="px-4 py-4">Projet</th><th className="px-4 py-4">État</th><th className="px-4 py-4">Date de réalisation</th><th className="px-4 py-4">Date de suppression</th><th className="px-4 py-4 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{tasks.map((task) => <tr key={task.id} className="transition hover:bg-blue-50/30">
            <td className="px-5 py-4"><p className="max-w-[280px] truncate text-xs font-semibold text-[#0C204D]">{task.title}</p><p className="mt-1 max-w-[320px] truncate text-[10px] text-slate-400">{task.description || 'Aucune description'}</p></td>
            {isAdmin && <td className="px-4 py-4 text-xs text-slate-600">{task.user?.name ?? task.owner_name ?? '—'}</td>}
            <td className="px-4 py-4 text-xs text-slate-500">{task.project?.name ?? '—'}</td>
            <td className="px-4 py-4">{task.deleted_at ? <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700"><Trash2 size={12} /> Supprimée</span> : <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700"><CheckCircle2 size={12} /> Réalisée</span>}</td>
            <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{dateLabel(task.completed_at)}</td>
            <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{dateLabel(task.deleted_at)}</td>
            <td className="px-4 py-4 text-right">{task.deleted_at && (isAdmin || task.user_id === currentUserId) ? <button onClick={() => restore(task)} title="Restaurer la tâche" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-semibold text-[#2563EB] hover:bg-blue-50"><RotateCcw size={14} /> Restaurer</button> : <span className="text-[10px] text-slate-300">—</span>}</td>
        </tr>)}</tbody></table></div></div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><Archive size={22} /></span><h2 className="mt-4 text-sm font-bold text-[#0C204D]">Aucun élément dans l’historique</h2><p className="mt-1 text-xs text-slate-400">Les tâches réalisées ou supprimées apparaîtront ici.</p></div>}
    </AuthenticatedLayout>;
}
