import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ConfirmDeleteModal from '@/Components/ConfirmDeleteModal';
import Toast from '@/Components/Toast';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3,
    FolderKanban, ListChecks, Pencil, Plus, Sparkles, Target, X,
} from 'lucide-react';
import { useState } from 'react';

const dateLabel = (date) => date
    ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'À définir';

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

const addDays = (date, days) => {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
};

export default function ProjectShow({ project, isAdmin, today, todayTasks, upcomingTasks, completedTasks, stats }) {
    const currentUserId = usePage().props.auth.user.id;
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [updatingTask, setUpdatingTask] = useState(null);
    const [toast, setToast] = useState('');
    const owned = project.user_id === currentUserId;
    const canManageTasks = !isAdmin || owned;
    const { data, setData, post, patch, processing, errors, reset } = useForm({
        title: '', description: '', status: 'todo', priority: 'normal', due_date: today, project_id: project.id,
    });

    const openForm = (status = 'todo', task = null) => {
        setEditing(task);
        setData(task ? {
            title: task.title,
            description: task.description ?? '',
            status: task.status,
            priority: task.priority,
            due_date: task.due_date?.slice(0, 10) ?? '',
            project_id: project.id,
        } : {
            title: '', description: '', status, priority: 'normal',
            due_date: status === 'done' ? today : status === 'todo' ? today : '', project_id: project.id,
        });
        setShowForm(true);
    };

    const closeForm = () => { setShowForm(false); setEditing(null); reset(); };
    const submit = (event) => {
        event.preventDefault();
        const options = {
            onSuccess: () => {
                window.dispatchEvent(new Event('task-deadline-notifications:refresh'));
                closeForm();
            },
        };
        editing ? patch(route('tasks.update', editing.id), options) : post(route('tasks.store'), options);
    };
    const changeStatus = (task, status) => {
        setUpdatingTask(task.id);
        router.patch(route('tasks.status', task.id), { status }, {
            preserveScroll: true,
            onSuccess: () => window.dispatchEvent(new Event('task-deadline-notifications:refresh')),
            onFinish: () => setUpdatingTask(null),
        });
    };
    const notifyTaskDeleted = () => setToast('Tâche supprimée et conservée dans l’historique.');

    return <AuthenticatedLayout>
        <Head title={project.name} />
        <Link href={route('projects.index')} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#2563EB]">
            <ChevronLeft size={17} /> Tous les projets
        </Link>

        <section className="mb-8 overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.35)]">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0C204D] via-[#15366F] to-[#2563EB] px-6 py-7 text-white sm:px-8 sm:py-9">
                <span className="absolute -right-10 -top-28 h-72 w-72 rounded-full border border-white/10" />
                <span className="absolute right-16 -top-8 h-44 w-44 rounded-full border border-white/10" />
                <div className="relative flex flex-wrap items-start justify-between gap-5">
                    <div className="max-w-3xl">
                        <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-blue-200"><FolderKanban size={15} /> Espace projet{isAdmin && !owned ? ` · ${project.user?.name ?? project.owner_name ?? 'Compte supprimé'}` : ''}</div>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{project.name}</h1>
                        <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100/80">{project.description || 'Suivez l’avancement, organisez les prochaines tâches et retrouvez le travail réalisé.'}</p>
                        <div className="mt-5 flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-blue-50"><CalendarDays size={14} /> Début · {dateLabel(project.start_date)}</span><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-blue-50"><CalendarDays size={14} /> Limite · {dateLabel(project.due_date)}</span><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-blue-50"><Clock3 size={14} /> Durée · {durationLabel(project.start_date, project.due_date, today)}</span></div>
                    </div>
                    {canManageTasks && <div className="flex flex-wrap gap-2">
                        <button onClick={() => openForm('todo')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#16366F] shadow-lg shadow-blue-950/15 transition hover:bg-blue-50"><Plus size={17} /> Nouvelle tâche</button>
                        <button onClick={() => openForm('done')} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"><Check size={17} /> Travail réalisé</button>
                    </div>}
                </div>
            </div>

            <div className="grid gap-6 px-6 py-6 sm:grid-cols-[1fr_1.2fr] sm:items-center sm:px-8">
                <div className="grid grid-cols-3 gap-3">
                    <Metric label="Total" value={stats.total} icon={ListChecks} />
                    <Metric label="À traiter" value={stats.active} icon={Clock3} />
                    <Metric label="Réalisées" value={stats.completed} icon={CheckCircle2} />
                </div>
                <div>
                    <div className="mb-2 flex items-center justify-between gap-3"><div><p className="text-sm font-bold text-[#0C204D]">Progression du projet</p><p className="mt-0.5 text-xs text-slate-400">{stats.completed} tâche{stats.completed === 1 ? '' : 's'} terminée{stats.completed === 1 ? '' : 's'} sur {stats.total}</p></div><span className="text-2xl font-bold tracking-tight text-[#2563EB]">{stats.progress}%</span></div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Progression du projet" aria-valuemin="0" aria-valuemax="100" aria-valuenow={stats.progress}><div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-[width] duration-500" style={{ width: `${stats.progress}%` }} /></div>
                </div>
            </div>
        </section>

        <div className="space-y-6">
            <TaskSection isAdmin={isAdmin}
                title="À traiter aujourd’hui"
                subtitle="Les tâches planifiées pour aujourd’hui."
                icon={Clock3}
                tasks={todayTasks}
                pageName="page_today"
                projectId={project.id}
                today={today}
                owned={canManageTasks}
                updatingTask={updatingTask}
                projectName={project.name}
                quickDate={today}
                quickStatus="todo"
                quickPlaceholder="Ajouter une tâche à faire aujourd’hui…"
                onDeleted={notifyTaskDeleted}
                onEdit={(task) => openForm('todo', task)}
                onStatus={changeStatus}
            />
            <TaskSection isAdmin={isAdmin}
                title="À traiter prochainement"
                subtitle="À venir et en retard : les tâches restent visibles après leur date prévue."
                icon={Target}
                tasks={upcomingTasks}
                pageName="page_upcoming"
                projectId={project.id}
                today={today}
                owned={canManageTasks}
                updatingTask={updatingTask}
                projectName={project.name}
                quickDate={addDays(today, 1)}
                quickStatus="todo"
                quickPlaceholder="Ajouter une tâche pour les prochains jours…"
                onDeleted={notifyTaskDeleted}
                onEdit={(task) => openForm('todo', task)}
                onStatus={changeStatus}
            />
            <TaskSection isAdmin={isAdmin}
                title="Travaux réalisés"
                subtitle="Les tâches terminées pour ce projet."
                icon={CheckCircle2}
                tasks={completedTasks}
                pageName="page_completed"
                projectId={project.id}
                today={today}
                owned={canManageTasks}
                updatingTask={updatingTask}
                projectName={project.name}
                quickDate={today}
                quickStatus="done"
                quickPlaceholder="Enregistrer rapidement un travail réalisé…"
                onDeleted={notifyTaskDeleted}
                onEdit={(task) => openForm('done', task)}
                onStatus={changeStatus}
            />
        </div>

        {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C204D]/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="project-task-title">
            <form onSubmit={submit} className="my-6 w-full max-w-[600px] rounded-[26px] border border-slate-100 bg-white p-6 shadow-2xl sm:p-8">
                <div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><Sparkles size={19} /></span><h2 id="project-task-title" className="text-xl font-bold text-[#0C204D]">{editing ? 'Modifier la tâche' : data.status === 'done' ? 'Enregistrer un travail réalisé' : 'Créer une tâche'}</h2><p className="mt-1 text-sm text-slate-400">Informations détaillées pour « {project.name} ».</p></div><button type="button" onClick={closeForm} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
                <div className="space-y-4">
                    <Field label="Titre de la tâche" error={errors.title}><input required autoFocus maxLength="255" value={data.title} onChange={(event) => setData('title', event.target.value)} placeholder="Ex. Préparer la présentation" className="form-control" /></Field>
                    <Field label="Description" error={errors.description}><textarea rows="4" value={data.description} onChange={(event) => setData('description', event.target.value)} placeholder="Ajoutez des détails ou le résultat obtenu…" className="form-control resize-y" /></Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Date prévue" error={errors.due_date}><input type="date" value={data.due_date} onChange={(event) => setData('due_date', event.target.value)} className="form-control" /></Field>
                        <Field label="Priorité" error={errors.priority}><select value={data.priority} onChange={(event) => setData('priority', event.target.value)} className="form-control"><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option><option value="urgent">Urgente</option></select></Field>
                        <Field label="État" error={errors.status}><select value={data.status} onChange={(event) => setData('status', event.target.value)} className="form-control"><option value="todo">À traiter</option><option value="in_progress">En cours</option><option value="done">Travail réalisé</option></select></Field>
                    </div>
                </div>
                <div className="mt-7 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={closeForm} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button disabled={processing} className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-200 disabled:opacity-50">{editing ? 'Enregistrer les modifications' : 'Enregistrer la tâche'}</button></div>
            </form>
        </div>}
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function Metric({ label, value, icon: Icon }) {
    return <div className="rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-3.5 sm:px-4"><div className="flex items-center justify-between gap-2"><span className="text-2xl font-bold tracking-tight text-[#0C204D]">{value}</span><Icon size={17} className="text-blue-500" /></div><p className="mt-1 text-[11px] font-medium text-slate-500 sm:text-xs">{label}</p></div>;
}

function TaskSection({ isAdmin, title, subtitle, icon: Icon, tasks, pageName, today, owned, updatingTask, projectId, projectName, quickDate, quickStatus, quickPlaceholder, onDeleted, onEdit, onStatus }) {
    const done = quickStatus === 'done';
    const countLabel = `${tasks.total} tâche${tasks.total === 1 ? '' : 's'}`;

    return <section className="overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.3)]">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
            <div className="flex items-center gap-3.5"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${done ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-[#2563EB]'}`}><Icon size={22} /></span><div><h2 className="text-lg font-bold tracking-tight text-[#0C204D] sm:text-xl">{title}</h2><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div></div>
            <span className="rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">{countLabel}</span>
        </header>

        <div className="divide-y divide-slate-100 px-4 sm:px-7">
            {tasks.data.length ? tasks.data.map((task) => <TaskRow isAdmin={isAdmin} key={task.id} task={task} today={today} owned={owned} projectName={projectName} updating={updatingTask === task.id} onEdit={onEdit} onStatus={onStatus} onDeleted={onDeleted} />) : <div className="py-9 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-300"><Icon size={20} /></span><p className="mt-3 text-sm font-medium text-slate-500">Aucune tâche dans cette section</p><p className="mt-1 text-xs text-slate-400">Ajoutez une tâche avec le champ rapide ci-dessous.</p></div>}
        </div>

        {tasks.total > 0 && <ProjectTaskPagination projectId={projectId} pageName={pageName} pagination={tasks} />}

        {owned && <QuickTaskInput projectId={projectId} projectName={projectName} date={quickDate} status={quickStatus} placeholder={quickPlaceholder} />}
    </section>;
}

function ProjectTaskPagination({ projectId, pageName, pagination }) {
    const changePage = (page) => {
        const query = Object.fromEntries(new URLSearchParams(window.location.search));
        router.get(route('projects.show', projectId), { ...query, [pageName]: page }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const pages = pagination.last_page <= 5
        ? Array.from({ length: pagination.last_page }, (_, index) => index + 1)
        : [...new Set([1, pagination.current_page - 1, pagination.current_page, pagination.current_page + 1, pagination.last_page])]
            .filter((page) => page >= 1 && page <= pagination.last_page)
            .sort((a, b) => a - b);
    const items = pages.flatMap((page, index) => {
        const previousPage = pages[index - 1];
        return [...(previousPage && page - previousPage > 1 ? [{ type: 'ellipsis', key: `ellipsis-${page}` }] : []), { type: 'page', page }];
    });

    return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:px-7">
        <p className="text-xs text-slate-500">Éléments {pagination.from}–{pagination.to} sur {pagination.total}</p>
        {pagination.last_page > 1 && <nav aria-label={`Pagination : ${pageName}`} className="flex items-center gap-1">
            <button type="button" onClick={() => changePage(pagination.current_page - 1)} disabled={pagination.current_page <= 1} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={14} /> Précédent</button>
            {items.map((item) => item.type === 'ellipsis'
                ? <span key={item.key} aria-hidden="true" className="px-1 text-xs text-slate-400">…</span>
                : <button key={item.page} type="button" aria-label={`Page ${item.page}`} aria-current={item.page === pagination.current_page ? 'page' : undefined} onClick={() => changePage(item.page)} className={`min-w-8 rounded-lg border px-2 py-2 text-xs font-semibold transition ${item.page === pagination.current_page ? 'border-[#0C204D] bg-[#0C204D] text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{item.page}</button>)}
            <button type="button" onClick={() => changePage(pagination.current_page + 1)} disabled={pagination.current_page >= pagination.last_page} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Suivant <ChevronRight size={14} /></button>
        </nav>}
    </div>;
}

function TaskRow({ isAdmin, task, today, owned, projectName, updating, onEdit, onStatus, onDeleted }) {
    const isDone = task.status === 'done';
    const overdue = !isDone && task.due_date && task.due_date.slice(0, 10) < today;
    const dateText = isDone
        ? `Réalisée le ${dateLabel(task.completed_at ?? task.due_date)}`
        : task.due_date ? `Prévue le ${dateLabel(task.due_date)}` : 'Sans date prévue';

    return <article className="flex flex-col gap-4 py-5 sm:flex-row sm:items-start sm:gap-5 sm:py-6">
        <label className="flex shrink-0 items-start gap-3 sm:pt-1">
            <input type="checkbox" checked={isDone} disabled={!owned || updating} onChange={(event) => onStatus(task, event.target.checked ? 'done' : 'todo')} aria-label={`${isDone ? 'Rouvrir' : 'Terminer'} la tâche ${task.title}`} className="mt-0.5 h-5 w-5 cursor-pointer rounded-md border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50" />
            <span className="sr-only">{isDone ? 'Terminée' : 'À traiter'}</span>
        </label>
        <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5"><h3 className={`text-base font-semibold leading-6 ${isDone ? 'text-slate-400 line-through decoration-emerald-400' : 'text-[#0C204D]'}`}>{task.title}</h3>{task.status === 'in_progress' && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">En cours</span>}{overdue && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700">En retard</span>}</div>
            {task.description ? <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-slate-600">{task.description}</p> : <p className="mt-1.5 text-sm italic text-slate-400">Aucune description</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500"><span className={`inline-flex items-center gap-1.5 ${overdue ? 'font-semibold text-rose-600' : ''}`}><CalendarDays size={14} />{dateText}</span><span className="inline-flex items-center gap-1.5"><FolderKanban size={13} />{projectName}</span>{isAdmin && task.owner_name && <span>Collaborateur · {task.user?.name ?? task.owner_name}</span>}</div>
        </div>
        {owned && <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">{!isDone && <button type="button" onClick={() => onStatus(task, 'done')} disabled={updating} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50">Terminer</button>}{isDone && <button type="button" onClick={() => onStatus(task, 'todo')} disabled={updating} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 disabled:opacity-50">Rouvrir</button>}<button type="button" title="Modifier" aria-label={`Modifier ${task.title}`} onClick={() => onEdit(task)} className="rounded-xl p-2.5 text-slate-400 transition hover:bg-blue-50 hover:text-[#2563EB]"><Pencil size={17} /></button><ConfirmDeleteModal task={task} projectName={projectName} onDeleted={onDeleted} className="rounded-xl p-2.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" iconSize={17} /></div>}
    </article>;
}

function QuickTaskInput({ projectId, projectName, date, status, placeholder }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        title: '', description: '', status, priority: 'normal', due_date: date, project_id: projectId,
    });

    const submit = (event) => {
        event.preventDefault();
        post(route('tasks.store'), {
            preserveScroll: true,
            onSuccess: () => {
                window.dispatchEvent(new Event('task-deadline-notifications:refresh'));
                reset('title');
            },
        });
    };

    return <form onSubmit={submit} className="border-t border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-7 sm:py-5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
            <label className="sr-only" htmlFor={`quick-task-${status}-${date}`}>{placeholder}</label>
            <input id={`quick-task-${status}-${date}`} required maxLength="255" value={data.title} onChange={(event) => setData('title', event.target.value)} placeholder={placeholder} className="form-control min-w-0 flex-1 !rounded-xl !border-slate-200 !bg-white !py-3 text-sm placeholder:text-slate-400 focus:!border-blue-400" />
            <button type="submit" disabled={processing} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${status === 'done' ? 'bg-emerald-600 shadow-emerald-100 hover:bg-emerald-700' : 'bg-[#2563EB] shadow-blue-100 hover:bg-blue-700'}`}><Plus size={16} />{status === 'done' ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
        {errors.title && <p className="mt-2 text-xs font-medium text-rose-600">{errors.title}</p>}
        <p className="mt-2 text-[11px] text-slate-400">{status === 'done' ? 'Enregistrée comme réalisée · ' : 'Date prévue · '}{dateLabel(date)}{projectName ? ` · ${projectName}` : ''}</p>
    </form>;
}

function Field({ label, error, children }) {
    return <label className="block text-sm font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span>}</label>;
}
