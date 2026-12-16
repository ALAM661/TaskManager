import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Toast from '@/Components/Toast';
import { Head, Link, router } from '@inertiajs/react';
import { Activity, ArrowDownToLine, BriefcaseBusiness, CalendarDays, CheckCircle2, ChevronLeft, Circle, Clock3, Eye, FileText, Filter, FolderKanban, ListChecks, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';

const statusNames = { todo: 'À traiter', in_progress: 'En cours', done: 'Réalisée' };
const dateLabel = (value) => value ? new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sans date';
const durationLabel = (start, end, today) => {
    if (!start) return 'Durée à définir';
    const from = new Date(`${start.slice(0, 10)}T00:00:00Z`);
    const to = new Date(`${(end ?? today).slice(0, 10)}T00:00:00Z`);
    const difference = Math.round((to - from) / 86400000);
    if (end) {
        if (difference < 0) return 'Dates à vérifier';
        const days = difference + 1;
        return `${days} jour${days === 1 ? '' : 's'}`;
    }
    if (difference < 0) return `Démarre dans ${Math.abs(difference)} jour${Math.abs(difference) === 1 ? '' : 's'}`;
    if (difference === 0) return 'Démarre aujourd’hui';
    return `${difference} jour${difference === 1 ? '' : 's'} écoulé${difference === 1 ? '' : 's'}`;
};
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export default function CollaboratorShow({ collaborator, projects, tasks, reports, filters, today, stats }) {
    const [criteria, setCriteria] = useState(filters);
    const [toast, setToast] = useState('');
    const apply = (event) => {
        event.preventDefault();
        const params = Object.fromEntries(Object.entries(criteria).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('admin.collaborators.show', collaborator.id), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const clear = () => {
        const next = { user_id: '', project_id: '', status: '', date_from: '', date_to: '' };
        setCriteria(next);
        router.get(route('admin.collaborators.show', collaborator.id), {}, { preserveState: true, preserveScroll: true, replace: true });
    };
    const restore = (task) => router.patch(route('tasks.restore', task.id), {}, { preserveScroll: true, onSuccess: () => setToast('Tâche restaurée dans les tâches actives.') });

    const active = tasks.filter((task) => !task.deleted_at && task.status !== 'done');
    const todayTasks = active.filter((task) => task.due_date?.slice(0, 10) === today);
    const upcoming = active.filter((task) => task.due_date?.slice(0, 10) !== today);
    const completed = tasks.filter((task) => !task.deleted_at && task.status === 'done');
    const deleted = tasks.filter((task) => task.deleted_at);

    return <AuthenticatedLayout>
        <Head title={collaborator.name} />
        <Link href={route('admin.collaborators.index')} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#2563EB]"><ChevronLeft size={17} /> Vue collaborateurs</Link>

        <section className="mb-7 overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.35)]">
            <div className="flex flex-wrap items-center gap-4 bg-gradient-to-br from-[#0C204D] to-[#2563EB] px-6 py-6 text-white sm:px-8 sm:py-7"><span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-sm font-bold">{initials(collaborator.name)}</span><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-200">Espace collaborateur</p><h1 className="mt-1 truncate text-2xl font-bold tracking-tight">{collaborator.name}</h1><p className="mt-1 text-sm text-blue-100/75">{collaborator.email}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${collaborator.is_active ? 'bg-emerald-400/15 text-emerald-100' : 'bg-white/10 text-blue-100'}`}>{collaborator.is_active ? 'Compte actif' : 'Compte désactivé'}</span></div>
            <div className="grid gap-5 p-5 sm:grid-cols-[1fr_1.2fr] sm:p-7">
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-3"><Metric label="Projets personnels" value={stats.projects} icon={BriefcaseBusiness} /><Metric label="Tâches actives" value={stats.active_tasks} icon={ListChecks} /><Metric label="Aujourd’hui" value={stats.today} icon={Clock3} /><Metric label="À venir / en retard" value={stats.upcoming} icon={Circle} /><Metric label="Travaux réalisés" value={stats.completed} icon={CheckCircle2} /><Metric label="Supprimées" value={stats.deleted} icon={Trash2} /></div>
                <div className="flex flex-col justify-center rounded-2xl bg-slate-50 p-5 sm:p-6"><div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-sm font-bold text-[#0C204D]">Progression réelle</p><p className="mt-1 text-xs text-slate-500">Tâches terminées parmi les tâches actives</p></div><span className="text-3xl font-bold text-[#2563EB]">{stats.completion}%</span></div><div className="h-3 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={`Progression de ${collaborator.name}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={stats.completion}><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-[width] duration-500" style={{ width: `${stats.completion}%` }} /></div><p className="mt-3 text-xs text-slate-500">{stats.completed} sur {stats.active_tasks} tâche{stats.active_tasks === 1 ? '' : 's'} actives terminée{stats.completed === 1 ? '' : 's'}.</p></div>
            </div>
        </section>

        <section className="mb-7">
            <div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-[#0C204D]">Projets</h2><p className="mt-1 text-xs text-slate-500">Espaces créés par {collaborator.name}.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">{projects.length} projet{projects.length === 1 ? '' : 's'}</span></div>
            {projects.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{projects.map((project) => {
                const completion = project.tasks_count ? Math.round((project.completed_tasks_count / project.tasks_count) * 100) : 0;
                return <Link key={project.id} href={route('projects.show', project.id)} className="group rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-blue-200 hover:shadow-md"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><FolderKanban size={18} /></span><div className="min-w-0"><h3 className="truncate text-sm font-bold text-[#0C204D]">{project.name}</h3><p className="mt-1 text-[10px] text-slate-400">{project.tasks_count} tâche{project.tasks_count === 1 ? '' : 's'} · {project.completed_tasks_count} réalisée{project.completed_tasks_count === 1 ? '' : 's'}</p></div></div><span className="text-xs font-bold text-[#2563EB]">{completion}%</span></div><div className="mt-3 space-y-1 text-[10px] text-slate-500"><p><CalendarDays size={12} className="mr-1 inline" />Début · {dateLabel(project.start_date)}</p><p><CalendarDays size={12} className="mr-1 inline" />Limite · {dateLabel(project.due_date)}</p><p className="font-semibold text-blue-600">Durée · {durationLabel(project.start_date, project.due_date, today)}</p></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${completion}%` }} /></div></Link>;
            })}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center"><FolderKanban size={22} className="mx-auto text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-600">Aucun projet créé</p><p className="mt-1 text-xs text-slate-400">Cet espace personnel est vide pour le moment.</p></div>}
        </section>

        <section className="mb-7 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] sm:p-5">
            <form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(170px,1.3fr)_repeat(3,minmax(140px,1fr))_auto]">
                <Field label="Projet"><select value={criteria.project_id ?? ''} onChange={(event) => setCriteria({ ...criteria, project_id: event.target.value })} className="form-control !py-2"><option value="">Tous les projets</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></Field>
                <Field label="Statut"><select value={criteria.status ?? ''} onChange={(event) => setCriteria({ ...criteria, status: event.target.value })} className="form-control !py-2"><option value="">Tous les statuts</option><option value="todo">À traiter</option><option value="in_progress">En cours</option><option value="done">Travaux réalisés</option><option value="deleted">Supprimées</option></select></Field>
                <Field label="Période du"><input type="date" value={criteria.date_from ?? ''} onChange={(event) => setCriteria({ ...criteria, date_from: event.target.value })} className="form-control !py-2" /></Field>
                <Field label="Période au"><input type="date" value={criteria.date_to ?? ''} onChange={(event) => setCriteria({ ...criteria, date_to: event.target.value })} className="form-control !py-2" /></Field>
                <div className="flex gap-2"><button className="inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C204D] px-4 text-xs font-semibold text-white hover:bg-[#173366]"><Filter size={15} /> Filtrer</button><button type="button" title="Effacer les filtres" onClick={clear} className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"><X size={16} /></button></div>
            </form>
            <p className="mt-3 text-[11px] text-slate-400">La période s’applique aux tâches et aux rapports de travail.</p>
        </section>

        <section className="mb-7 overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.3)]">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><FileText size={19} /></span><div><h2 className="text-base font-bold text-[#0C204D]">Rapports de travail</h2><p className="mt-0.5 text-xs text-slate-400">PDF déposés par {collaborator.name}.</p></div></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{reports.length} rapport{reports.length === 1 ? '' : 's'}</span></header>
            {reports.length ? <div className="divide-y divide-slate-100">{reports.map((report) => <article key={report.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500"><FileText size={17} /></span><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-[#0C204D]">{report.title}</h3><p className="mt-1 truncate text-xs text-slate-500">{report.original_name}</p><p className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400"><CalendarDays size={12} />{dateLabel(report.report_date)}</p></div></div><div className="flex shrink-0 items-center gap-2"><a href={route('reports.view', report.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 px-3 py-2 text-xs font-semibold text-[#2563EB] transition hover:bg-blue-50"><Eye size={14} /> Voir PDF</a><a href={route('reports.download', report.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C204D] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#173366]"><ArrowDownToLine size={14} /> Télécharger</a></div></article>)}</div> : <div className="px-5 py-10 text-center"><FileText size={21} className="mx-auto text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-600">Aucun rapport pour cette période</p><p className="mt-1 text-xs text-slate-400">Les rapports PDF transmis apparaîtront ici.</p></div>}
        </section>

        <div className="space-y-6">
            <TaskSection title="Tâches du jour" subtitle="Tâches prévues aujourd’hui" icon={Clock3} tasks={todayTasks} today={today} onRestore={restore} />
            <TaskSection title="Tâches futures" subtitle="Inclut les tâches en retard et sans date qui restent à traiter" icon={Activity} tasks={upcoming} today={today} onRestore={restore} />
            <TaskSection title="Travaux réalisés" subtitle="Historique des tâches terminées" icon={CheckCircle2} tasks={completed} today={today} onRestore={restore} />
            <TaskSection title="Tâches supprimées" subtitle="Tâches conservées dans l’historique et restaurables" icon={Trash2} tasks={deleted} today={today} deleted onRestore={restore} />
        </div>
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function Metric({ label, value, icon: Icon }) { return <article className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3"><div className="flex items-center justify-between gap-2"><span className="text-xl font-bold text-[#0C204D]">{value}</span><Icon size={16} className="text-blue-500" /></div><p className="mt-1 text-[10px] leading-4 text-slate-500">{label}</p></article>; }

function TaskSection({ title, subtitle, icon: Icon, tasks, today, deleted = false, onRestore }) {
    return <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.3)]">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${deleted ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-[#2563EB]'}`}><Icon size={19} /></span><div><h2 className="text-base font-bold text-[#0C204D]">{title}</h2><p className="mt-0.5 text-xs text-slate-400">{subtitle}</p></div></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{tasks.length}</span></header>
        {tasks.length ? <div className="divide-y divide-slate-100 px-5 sm:px-6">{tasks.map((task) => <article key={task.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-[#0C204D]">{task.title}</h3>{deleted ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Supprimée</span> : <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${task.status === 'done' ? 'bg-emerald-50 text-emerald-700' : task.status === 'in_progress' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{statusNames[task.status]}</span>}{!deleted && task.status !== 'done' && task.due_date && task.due_date.slice(0, 10) < today && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">En retard</span>}</div><p className="mt-1.5 whitespace-pre-line text-xs leading-5 text-slate-500">{task.description || 'Aucune description'}</p><div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400"><span className="inline-flex items-center gap-1"><FolderKanban size={12} />{task.project?.name ?? 'Sans projet'}</span><span className="inline-flex items-center gap-1"><CalendarDays size={12} />{deleted ? `Supprimée le ${dateLabel(task.deleted_at)}` : task.status === 'done' ? `Réalisée le ${dateLabel(task.completed_at ?? task.due_date)}` : `Prévue le ${dateLabel(task.due_date)}`}</span>{deleted && task.completed_at && <span>Réalisée le {dateLabel(task.completed_at)}</span>}</div></div>
            {deleted && <button type="button" onClick={() => onRestore(task)} className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-blue-100 px-3 py-2 text-[11px] font-semibold text-[#2563EB] transition hover:bg-blue-50"><RotateCcw size={14} /> Restaurer</button>}
        </article>)}</div> : <div className="px-5 py-9 text-center"><Icon size={20} className="mx-auto text-slate-300" /><p className="mt-2 text-sm font-medium text-slate-500">Aucune tâche dans cette section</p></div>}
    </section>;
}

function Field({ label, children }) { return <label className="block text-[11px] font-semibold text-slate-500">{label}{children}</label>; }
