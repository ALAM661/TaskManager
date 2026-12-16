import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, CheckCheck, CircleDashed, Clock3, FolderKanban, ListTodo, Plus, UsersRound } from 'lucide-react';

const statuses = {
    todo: { label: 'À faire', dot: 'bg-slate-400', pill: 'bg-slate-100 text-slate-600' },
    in_progress: { label: 'En cours', dot: 'bg-blue-500', pill: 'bg-blue-50 text-blue-700' },
    done: { label: 'Terminée', dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700' },
};
const dateLabel = (date) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Sans date';
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export default function Dashboard({ stats, recentTasks, isAdmin, activeUsers, hasProjects }) {
    const cards = [
        { label: 'Toutes les tâches', value: stats.total, icon: ListTodo, tone: 'blue', note: 'Dans votre espace' },
        { label: 'À faire', value: stats.todo, icon: CircleDashed, tone: 'slate', note: 'À démarrer' },
        { label: 'En cours', value: stats.in_progress, icon: Clock3, tone: 'violet', note: 'En progression' },
        { label: 'Terminées', value: stats.done, icon: CheckCheck, tone: 'green', note: 'Accomplies' },
        { label: 'En retard', value: stats.overdue, icon: Clock3, tone: 'rose', note: 'À prioriser' },
    ];
    const tones = {
        blue: 'bg-blue-50 text-[#2563EB]', slate: 'bg-slate-100 text-slate-600',
        violet: 'bg-violet-50 text-violet-600', green: 'bg-emerald-50 text-emerald-600', rose: 'bg-rose-50 text-rose-600',
    };

    return <AuthenticatedLayout>
        <Head title="Vue générale" />
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">{isAdmin ? 'Vue d’ensemble · Équipe' : 'Votre espace de travail'}</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Bonjour, bienvenue 👋</h1><p className="mt-2 text-sm text-slate-500">Voici ce qui se passe dans votre espace aujourd’hui.</p></div>
            <div className="flex gap-2"><Link href={route('projects.index')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-[#2563EB]"><FolderKanban size={16} /> Projets</Link>{!isAdmin && <Link href={route('tasks.index')} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><Plus size={16} /> Nouvelle tâche</Link>}</div>
        </div>

        {!isAdmin && !hasProjects && <section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-5 sm:p-6"><div><p className="text-sm font-bold text-[#0C204D]">Votre espace personnel est prêt</p><p className="mt-1 text-xs text-slate-500">Créez votre premier projet pour commencer à organiser vos tâches.</p></div><Link href={route('projects.index', { create: 1 })} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><Plus size={16} /> Créer mon premier projet</Link></section>}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map(({ label, value, icon: Icon, tone, note }, index) => <article key={label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]">
                <div className="flex items-start justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={19} /></span><span className="text-slate-300">{index === 0 ? <ArrowUpRight size={17} /> : index === 4 ? <ArrowDownRight size={17} /> : null}</span></div>
                <p className="mt-5 text-[26px] font-bold tracking-tight text-[#0C204D]">{value}</p><p className="mt-1 text-xs font-semibold text-slate-700">{label}</p><p className="mt-1 text-[11px] text-slate-400">{note}</p>
            </article>)}
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.8fr)]">
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6"><div><h2 className="text-sm font-bold text-[#0C204D]">Activité récente</h2><p className="mt-1 text-xs text-slate-400">{isAdmin ? 'Dernières tâches de toute l’équipe' : 'Vos tâches mises à jour récemment'}</p></div><Link href={route('tasks.index')} className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-blue-800">Toutes les tâches <ArrowRight size={14} /></Link></div>
                 {recentTasks.length === 0 ? <div className="px-6 py-16 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><ListTodo size={22} /></span><p className="mt-4 text-sm font-semibold text-slate-700">Aucune tâche pour le moment</p><p className="mt-1 text-xs text-slate-400">Créez une tâche pour commencer à suivre votre travail.</p>{!isAdmin && <Link href={route('tasks.index')} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white"><Plus size={14} /> Créer une tâche</Link>}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[590px] text-left"><thead><tr className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-400"><th className="px-6 py-3">Tâche</th>{isAdmin && <th className="px-4 py-3">Collaborateur</th>}<th className="px-4 py-3">Statut</th><th className="px-4 py-3">Échéance</th></tr></thead><tbody className="divide-y divide-slate-100">{recentTasks.map((task) => <tr key={task.id} className="transition hover:bg-slate-50/60"><td className="px-6 py-4"><p className="max-w-[260px] truncate text-xs font-semibold text-slate-700">{task.title}</p><p className="mt-1 text-[10px] text-slate-400">{task.project?.name ?? task.owner_name ?? 'Sans projet'}</p></td>{isAdmin && <td className="px-4 py-4"><span className="flex items-center gap-2 text-xs text-slate-600"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[9px] font-bold text-[#2563EB]">{initials(task.user?.name ?? task.owner_name)}</span>{task.user?.name ?? task.owner_name ?? 'Compte supprimé'}</span></td>}<td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statuses[task.status]?.pill}`}><span className={`h-1.5 w-1.5 rounded-full ${statuses[task.status]?.dot}`} />{statuses[task.status]?.label}</span></td><td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{dateLabel(task.due_date)}</td></tr>)}</tbody></table></div>}
            </section>

            <div className="space-y-6">
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] sm:p-6">
                    <div className="flex items-start justify-between"><div><h2 className="text-sm font-bold text-[#0C204D]">Progression globale</h2><p className="mt-1 text-xs text-slate-400">Tâches terminées sur le total</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCheck size={18} /></span></div>
                    <div className="mt-6 flex items-end justify-between"><span className="text-4xl font-bold tracking-tight text-[#0C204D]">{stats.completion}<span className="text-xl text-slate-400">%</span></span><span className="pb-1 text-xs text-slate-400">{stats.done} sur {stats.total}</span></div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-400 transition-all" style={{ width: `${stats.completion}%` }} /></div>
                    <div className="mt-5 space-y-3">{[['À faire', stats.todo, 'bg-slate-400'], ['En cours', stats.in_progress, 'bg-blue-500'], ['Terminées', stats.done, 'bg-emerald-500']].map(([label, count, color]) => <div key={label} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-slate-500"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span><span className="font-semibold text-slate-700">{count}</span></div>)}</div>
                </section>
                {isAdmin ? <Link href={route('admin.users.index')} className="group flex items-center justify-between rounded-2xl bg-[#0C204D] p-5 text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#102a60]"><div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><UsersRound size={18} /></span><p className="mt-4 text-lg font-bold">{activeUsers} comptes actifs</p><p className="mt-1 text-xs text-blue-100/65">Voir les membres et leur progression</p></div><ArrowRight size={19} className="text-blue-200 transition group-hover:translate-x-1" /></Link> : <Link href={route('projects.index')} className="group flex items-center justify-between rounded-2xl bg-[#0C204D] p-5 text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#102a60]"><div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><FolderKanban size={18} /></span><p className="mt-4 text-lg font-bold">Vos projets</p><p className="mt-1 text-xs text-blue-100/65">Organisez votre travail par projet</p></div><ArrowRight size={19} className="text-blue-200 transition group-hover:translate-x-1" /></Link>}
            </div>
        </div>
    </AuthenticatedLayout>;
}
