import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ConfirmDeleteModal from '@/Components/ConfirmDeleteModal';
import Toast from '@/Components/Toast';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { CalendarDays, Check, CheckCheck, CheckCircle2, ChevronDown, ChevronUp, CircleDashed, Clock3, Filter, LayoutGrid, List, Pencil, Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const columns = [
    { key: 'todo', label: 'À faire', dot: 'bg-slate-400', border: 'border-t-slate-300' },
    { key: 'in_progress', label: 'En cours', dot: 'bg-blue-500', border: 'border-t-blue-500' },
    { key: 'done', label: 'Terminée', dot: 'bg-emerald-500', border: 'border-t-emerald-500' },
];
const priorities = { low: 'Basse', normal: 'Normale', high: 'Haute', urgent: 'Urgente' };
const priorityStyle = { low: 'bg-slate-100 text-slate-600', normal: 'bg-blue-50 text-blue-700', high: 'bg-amber-50 text-amber-700', urgent: 'bg-rose-50 text-rose-700' };
const dateLabel = (date) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const blankTask = { title: '', description: '', status: 'todo', priority: 'normal', due_date: '', project_id: '' };
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export default function TasksIndex({ tasks, pagination, projects, isAdmin, filters, openTask = null }) {
    const currentUserId = usePage().props.auth.user.id;
    const [editing, setEditing] = useState(null);
    const [viewingTask, setViewingTask] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [toast, setToast] = useState('');
    const [view, setView] = useState(filters.view || 'table');
    const [criteria, setCriteria] = useState(filters);
    const { data, setData, post, patch, processing, errors, reset } = useForm(blankTask);

    useEffect(() => {
        if (openTask) setViewingTask(openTask);
    }, [openTask]);

    useEffect(() => {
        if (!viewingTask) return undefined;

        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setViewingTask(null);
        };
        document.addEventListener('keydown', closeOnEscape);

        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [viewingTask]);

    const applyFilters = (event) => {
        event?.preventDefault();
        const params = Object.fromEntries(Object.entries({ ...criteria, view }).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('tasks.index'), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const clearFilters = () => {
        const next = { search: '', status: '', project_id: '', due_date: '' };
        setCriteria(next);
        router.get(route('tasks.index'), { view }, { preserveState: true, preserveScroll: true, replace: true });
    };
    const changeView = (next) => {
        setView(next);
        const params = Object.fromEntries(Object.entries({ ...criteria, view: next }).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('tasks.index'), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const goToPage = (page) => {
        const params = Object.fromEntries(Object.entries({ ...criteria, view }).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('tasks.index'), { ...params, page }, { preserveState: true, preserveScroll: true });
    };
    const openCreate = () => { setEditing(null); reset(); setShowForm(true); };
    const openEdit = (task) => {
        setEditing(task);
        setData({ title: task.title, description: task.description ?? '', status: task.status, priority: task.priority, due_date: task.due_date?.slice(0, 10) ?? '', project_id: task.project_id ?? '' });
        setShowForm(true);
    };
    const closeForm = () => { setShowForm(false); setEditing(null); reset(); };
    const submitTask = (event) => {
        event.preventDefault();
        const options = {
            onSuccess: () => {
                window.dispatchEvent(new Event('task-deadline-notifications:refresh'));
                closeForm();
            },
        };
        if (editing) patch(route('tasks.update', editing.id), options);
        else post(route('tasks.store'), options);
    };
    const updateStatus = (task, status) => router.patch(route('tasks.status', task.id), { status }, {
        preserveScroll: true,
        onSuccess: () => {
            window.dispatchEvent(new Event('task-deadline-notifications:refresh'));
            setViewingTask((current) => current?.id === task.id ? { ...current, status } : current);
            if (status === 'done') setToast('Tâche terminée avec succès');
            else if (task.status === 'done') setToast('Tâche rouverte avec succès');
        },
    });
    const notifyTaskDeleted = () => {
        setToast('Tâche supprimée et conservée dans l’historique.');
        setViewingTask(null);
    };
    return <AuthenticatedLayout>
        <Head title="Mes tâches" />
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Espace de travail</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Mes tâches</h1><p className="mt-2 text-sm text-slate-500">{isAdmin ? 'Gérez et suivez vos tâches personnelles.' : 'Retrouvez, organisez et faites avancer vos tâches.'}</p></div>
            <button aria-label="Nouvelle tâche" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><Plus size={18} /> Nouvelle tâche</button>
        </div>

        <section className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] sm:p-5">
            <form onSubmit={applyFilters} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(190px,1.5fr)_repeat(4,minmax(130px,1fr))_auto]">
                <label className="block text-[11px] font-semibold text-slate-500">Rechercher
                    <span className="relative mt-1.5 block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={criteria.search} onChange={(e) => setCriteria({ ...criteria, search: e.target.value })} placeholder="Titre ou description" className="form-control !py-2 !pl-9" /></span>
                </label>
                <label className="block text-[11px] font-semibold text-slate-500">Statut<select value={criteria.status} onChange={(e) => setCriteria({ ...criteria, status: e.target.value })} className="form-control !py-2"><option value="">Tous les statuts</option>{columns.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
                <label className="block text-[11px] font-semibold text-slate-500">Projet<select value={criteria.project_id} onChange={(e) => setCriteria({ ...criteria, project_id: e.target.value })} className="form-control !py-2"><option value="">Tous les projets</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}{isAdmin && project.user_id ? ` · ${project.user?.name ?? ''}` : ''}</option>)}</select></label>
                <label className="block text-[11px] font-semibold text-slate-500">Date limite<input type="date" value={criteria.due_date} onChange={(e) => setCriteria({ ...criteria, due_date: e.target.value })} className="form-control !py-2" /></label>
                <div className="flex gap-2"><button className="inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C204D] px-4 text-xs font-semibold text-white transition hover:bg-[#173366]"><Filter size={15} /> Filtrer</button><button type="button" title="Effacer les filtres" onClick={clearFilters} className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"><X size={16} /></button></div>
            </form>
        </section>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500"><span className="font-bold text-slate-700">{pagination.total}</span> tâche{pagination.total === 1 ? '' : 's'} au total</p>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                <button onClick={() => changeView('table')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${view === 'table' ? 'bg-[#0C204D] text-white' : 'text-slate-500 hover:bg-slate-50'}`}><List size={15} /> Liste</button>
                <button onClick={() => changeView('kanban')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${view === 'kanban' ? 'bg-[#0C204D] text-white' : 'text-slate-500 hover:bg-slate-50'}`}><LayoutGrid size={15} /> Kanban</button>
            </div>
        </div>

        {view === 'table' ? <TaskTable tasks={tasks} isAdmin={false} currentUserId={currentUserId} onEdit={openEdit} onDeleted={notifyTaskDeleted} onStatus={updateStatus} onOpenTask={setViewingTask} /> : <Kanban tasks={tasks} isAdmin={false} currentUserId={currentUserId} onEdit={openEdit} onDeleted={notifyTaskDeleted} onStatus={updateStatus} onOpenTask={setViewingTask} statusFilter={criteria.status} />}
        <TaskPagination pagination={pagination} onPageChange={goToPage} />

        {viewingTask && <TaskDetailModal
            task={viewingTask}
            canManage={!isAdmin || Number(viewingTask.user_id) === Number(currentUserId)}
            onClose={() => setViewingTask(null)}
            onEdit={() => { setViewingTask(null); openEdit(viewingTask); }}
            onStatus={updateStatus}
            onDeleted={notifyTaskDeleted}
        />}

        {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C204D]/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
            <form onSubmit={submitTask} className="my-6 w-full max-w-[560px] rounded-[24px] border border-slate-100 bg-white p-6 shadow-2xl sm:p-8">
                <div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><Plus size={20} /></span><h2 id="task-form-title" className="text-xl font-bold text-[#0C204D]">{editing ? 'Modifier la tâche' : 'Créer une tâche'}</h2><p className="mt-1 text-xs text-slate-400">Ajoutez les informations pour organiser votre travail.</p></div><button type="button" onClick={closeForm} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100" aria-label="Fermer"><X size={19} /></button></div>
                <div className="space-y-4">
                    <Field label="Titre de la tâche" error={errors.title}><input required maxLength="255" autoFocus value={data.title} onChange={(e) => setData('title', e.target.value)} placeholder="Ex. Préparer la réunion de lancement" className="form-control" /></Field>
                    <Field label="Description" error={errors.description}><textarea rows="3" value={data.description} onChange={(e) => setData('description', e.target.value)} placeholder="Ajoutez quelques détails…" className="form-control resize-y" /></Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Projet" error={errors.project_id}><select value={data.project_id} onChange={(e) => setData('project_id', e.target.value)} className="form-control"><option value="">Aucun projet</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></Field>
                        <Field label="Priorité" error={errors.priority}><select value={data.priority} onChange={(e) => setData('priority', e.target.value)} className="form-control"><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option><option value="urgent">Urgente</option></select></Field>
                        <Field label="Statut" error={errors.status}><select value={data.status} onChange={(e) => setData('status', e.target.value)} className="form-control"><option value="todo">À faire</option><option value="in_progress">En cours</option><option value="done">Terminée</option></select></Field>
                        <Field label="Date limite" error={errors.due_date}><span className="relative block"><CalendarDays size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="date" value={data.due_date} onChange={(e) => setData('due_date', e.target.value)} className="form-control !pl-9" /></span></Field>
                    </div>
                </div>
                <div className="mt-7 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={closeForm} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button disabled={processing} className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-200 hover:bg-blue-700 disabled:opacity-50">{editing ? 'Enregistrer' : 'Créer la tâche'}</button></div>
            </form>
        </div>}
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function TaskTable({ tasks, isAdmin, currentUserId, onEdit, onDeleted, onStatus, onOpenTask }) {
    if (!tasks.length) return <EmptyState />;
    return <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead><tr className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400"><th className="px-5 py-4">Tâche</th>{isAdmin && <th className="px-4 py-4">Collaborateur</th>}<th className="px-4 py-4">Projet</th><th className="px-4 py-4">Priorité</th><th className="px-4 py-4">Statut</th><th className="px-4 py-4">Date limite</th><th className="px-4 py-4 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{tasks.map((task) => {
        const canManage = !isAdmin || Number(task.user_id) === Number(currentUserId);
        return <tr key={task.id} role="button" tabIndex={0} aria-label={`Ouvrir les détails de ${task.title}`} onClick={(event) => handleTaskClick(event, task, onOpenTask)} onKeyDown={(event) => handleTaskKeyDown(event, task, onOpenTask)} className="group cursor-pointer transition hover:bg-blue-50/30 focus:bg-blue-50/30 focus:outline-none">
        <td className="px-5 py-4"><div className="flex items-center gap-3"><span className={`h-2 w-2 shrink-0 rounded-full ${columns.find((item) => item.key === task.status)?.dot}`} /><div className="min-w-0"><p className="max-w-[280px] truncate text-xs font-semibold text-[#0C204D]">{task.title}</p><TaskDescription taskId={task.id} description={task.description} variant="table" /></div></div></td>
        {isAdmin && <td className="px-4 py-4"><span className="flex items-center gap-2 text-xs text-slate-600"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[9px] font-bold text-[#2563EB]">{initials(task.user?.name)}</span>{task.user?.name}</span></td>}
        <td className="px-4 py-4 text-xs text-slate-500">{task.project?.name ?? <span className="text-slate-300">—</span>}</td>
        <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${priorityStyle[task.priority]}`}>{priorities[task.priority]}</span></td>
        <td className="px-4 py-4">{!canManage ? <span className="inline-flex items-center gap-1.5 text-xs text-slate-600"><span className={`h-1.5 w-1.5 rounded-full ${columns.find((item) => item.key === task.status)?.dot}`} />{columns.find((item) => item.key === task.status)?.label}</span> : <select aria-label={`Statut de ${task.title}`} value={task.status} onChange={(event) => onStatus(task, event.target.value)} className="rounded-lg border-slate-200 py-1.5 pl-2 pr-7 text-[11px] font-medium text-slate-600 focus:border-blue-500 focus:ring-blue-500">{columns.map((column) => <option key={column.key} value={column.key}>{column.label}</option>)}</select>}</td>
        <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">{dateLabel(task.due_date)}</td>
        <td className="px-4 py-4">{canManage ? <div className="flex justify-end gap-1"><button type="button" title={task.status === 'done' ? 'Rouvrir la tâche' : 'Terminer la tâche'} aria-label={task.status === 'done' ? `Rouvrir ${task.title}` : `Terminer ${task.title}`} onClick={() => onStatus(task, task.status === 'done' ? 'todo' : 'done')} className={`rounded-lg p-2 transition ${task.status === 'done' ? 'text-blue-600 hover:bg-blue-50 hover:text-blue-700' : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700'}`}>{task.status === 'done' ? <RotateCcw size={16} /> : <CheckCircle2 size={16} />}</button><button type="button" title="Modifier" aria-label={`Modifier ${task.title}`} onClick={() => onEdit(task)} className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-700"><Pencil size={15} /></button><ConfirmDeleteModal task={task} onDeleted={onDeleted} className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50 hover:text-rose-700" iconSize={15} /></div> : <span className="block text-right text-xs text-slate-300">—</span>}</td>
    </tr>})}</tbody></table></div></div>;
}

function Kanban({ tasks, isAdmin, currentUserId, onEdit, onDeleted, onStatus, onOpenTask, statusFilter }) {
    const visibleColumns = statusFilter ? columns.filter((column) => column.key === statusFilter) : columns;

    return <div className={`grid items-start gap-4 ${visibleColumns.length === 1 ? 'grid-cols-1' : 'xl:grid-cols-3'}`}>{visibleColumns.map((column) => {
        const items = tasks.filter((task) => task.status === column.key);
        return <section key={column.key} className={`rounded-2xl border border-slate-200/80 border-t-[3px] ${column.border} bg-[#EEF2F8]/70 p-3.5`}>
            <div className="mb-4 flex items-center justify-between px-1 pt-1"><div className="flex items-center gap-2.5"><span className={`h-2.5 w-2.5 rounded-full ${column.dot}`} /><h2 className="text-xs font-bold text-[#0C204D]">{column.label}</h2><span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">{items.length}</span></div>{column.key === 'todo' && !isAdmin && <button onClick={() => document.querySelector('[aria-label="Nouvelle tâche"]')?.click()} title="Nouvelle tâche" className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-[#2563EB]"><Plus size={16} /></button>}</div>
            <div className="space-y-3">{items.map((task) => {
                const canManage = !isAdmin || Number(task.user_id) === Number(currentUserId);
                return <article key={task.id} role="button" tabIndex={0} aria-label={`Ouvrir les détails de ${task.title}`} onClick={(event) => handleTaskClick(event, task, onOpenTask)} onKeyDown={(event) => handleTaskKeyDown(event, task, onOpenTask)} className="cursor-pointer rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_8px_-6px_rgba(15,23,42,.25)] transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-400">
                <div className="flex items-start justify-between gap-2"><h3 className="text-xs font-bold leading-5 text-[#0C204D]">{task.title}</h3><span className={`shrink-0 rounded-md px-2 py-1 text-[9px] font-semibold ${priorityStyle[task.priority]}`}>{priorities[task.priority]}</span></div>
                <TaskDescription taskId={task.id} description={task.description} variant="kanban" />
                <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-slate-400"><span className="flex min-w-0 items-center gap-1.5 truncate"><FolderIcon />{task.project?.name ?? 'Sans projet'}</span><span className="flex shrink-0 items-center gap-1"><CalendarDays size={12} />{dateLabel(task.due_date)}</span></div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">{isAdmin && <span className="flex items-center gap-1.5 text-[10px] text-slate-500"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-[8px] font-bold text-[#2563EB]">{initials(task.user?.name)}</span>{task.user?.name}</span>}{canManage && <select aria-label={`Statut de ${task.title}`} value={task.status} onChange={(event) => onStatus(task, event.target.value)} className="rounded-lg border-slate-200 py-1 pl-2 pr-6 text-[10px] font-semibold text-slate-600">{columns.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}</select>}
                    {canManage && <div className="flex gap-1"><button type="button" title={task.status === 'done' ? 'Rouvrir la tâche' : 'Terminer la tâche'} aria-label={task.status === 'done' ? `Rouvrir ${task.title}` : `Terminer ${task.title}`} onClick={() => onStatus(task, task.status === 'done' ? 'todo' : 'done')} className={`rounded-md p-1.5 transition ${task.status === 'done' ? 'text-blue-600 hover:bg-blue-50 hover:text-blue-700' : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700'}`}>{task.status === 'done' ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}</button><button type="button" title="Modifier" aria-label={`Modifier ${task.title}`} onClick={() => onEdit(task)} className="rounded-md p-1.5 text-blue-600 hover:bg-blue-50 hover:text-blue-700"><Pencil size={13} /></button><ConfirmDeleteModal task={task} onDeleted={onDeleted} className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700" iconSize={13} /></div>}
                </div>
            </article>})}{items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-9 text-center"><span className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-300"><SlidersHorizontal size={17} /></span><p className="mt-2 text-[10px] text-slate-400">Aucune tâche dans cette colonne</p></div>}</div>
        </section>;
    })}</div>;
}

function FolderIcon() { return <Check size={12} className="text-slate-300" />; }
function TaskPagination({ pagination, onPageChange }) {
    if (pagination.last_page <= 1) return null;

    const visiblePages = new Set();
    if (pagination.last_page <= 5) {
        for (let page = 1; page <= pagination.last_page; page += 1) visiblePages.add(page);
    } else {
        visiblePages.add(1);
        visiblePages.add(pagination.last_page);
        let start = Math.max(2, pagination.current_page - 1);
        let end = Math.min(pagination.last_page - 1, pagination.current_page + 1);
        if (pagination.current_page <= 2) end = 3;
        if (pagination.current_page >= pagination.last_page - 1) start = pagination.last_page - 2;
        for (let page = start; page <= end; page += 1) visiblePages.add(page);
    }
    const pages = [...visiblePages].sort((a, b) => a - b);
    const pageItems = pages.flatMap((page, index) => {
        const previousPage = pages[index - 1];
        return [...(previousPage && page - previousPage > 1 ? [{ type: 'ellipsis', key: `ellipsis-${page}` }] : []), { type: 'page', page }];
    });

    return <nav aria-label="Pagination des tâches" className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{pagination.from}–{pagination.to} sur {pagination.total} tâche{pagination.total === 1 ? '' : 's'}</p>
        <div className="flex items-center gap-1">
            <button type="button" onClick={() => onPageChange(pagination.current_page - 1)} disabled={pagination.current_page <= 1} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Précédent</button>
            {pageItems.map((item) => item.type === 'ellipsis'
                ? <span key={item.key} className="px-1.5 text-xs text-slate-400" aria-hidden="true">…</span>
                : <button key={item.page} type="button" aria-label={`Page ${item.page}`} aria-current={item.page === pagination.current_page ? 'page' : undefined} onClick={() => onPageChange(item.page)} className={`min-w-9 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${item.page === pagination.current_page ? 'border-[#0C204D] bg-[#0C204D] text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{item.page}</button>)}
            <button type="button" onClick={() => onPageChange(pagination.current_page + 1)} disabled={pagination.current_page >= pagination.last_page} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Suivant</button>
        </div>
    </nav>;
}
function TaskDescription({ taskId, description, variant }) {
    const [expanded, setExpanded] = useState(false);
    if (!description) return null;

    const descriptionId = `task-description-${variant}-${taskId}`;
    const iconSize = variant === 'kanban' ? 12 : 13;

    return <div className="mt-1 min-w-0">
        <p id={descriptionId} className={`${expanded ? 'max-h-40 overflow-y-auto whitespace-pre-wrap' : 'line-clamp-2'} break-words text-[10px] leading-5 text-slate-500`}>
            {description}
        </p>
        <button
            type="button"
            aria-expanded={expanded}
            aria-controls={descriptionId}
            onClick={(event) => { event.stopPropagation(); setExpanded((current) => !current); }}
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 transition hover:text-[#2563EB]"
        >
            {expanded ? <><ChevronUp size={iconSize} /> Masquer la description</> : <><ChevronDown size={iconSize} /> Lire la description</>}
        </button>
    </div>;
}
function handleTaskClick(event, task, onOpenTask) {
    if (event.target.closest('button, select, input, a')) return;
    onOpenTask(task);
}
function handleTaskKeyDown(event, task, onOpenTask) {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    onOpenTask(task);
}
function TaskDetailModal({ task, canManage, onClose, onEdit, onStatus, onDeleted }) {
    const statusLabel = columns.find((column) => column.key === task.status)?.label ?? task.status;

    return <div role="dialog" aria-modal="true" aria-labelledby="task-detail-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C204D]/55 p-4 backdrop-blur-sm sm:p-6">
        <section className="my-auto max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[28px] border border-white/70 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,.5)]">
            <header className="sticky top-0 z-10 flex items-start justify-between gap-5 border-b border-slate-100 bg-white/95 px-6 py-5 backdrop-blur sm:px-8">
                <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#2563EB]">Détail de la tâche</p>
                    <h2 id="task-detail-title" className="mt-1 break-words text-xl font-bold tracking-tight text-[#0C204D] sm:text-2xl">{task.title}</h2>
                </div>
                <button type="button" aria-label="Fermer les détails" onClick={onClose} className="shrink-0 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X size={19} /></button>
            </header>

            <div className="space-y-6 px-6 py-6 sm:px-8">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <DetailField label="Projet"><span className="break-words">{task.project?.name ?? 'Sans projet'}</span></DetailField>
                    <DetailField label="Priorité"><span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${priorityStyle[task.priority]}`}>{priorities[task.priority]}</span></DetailField>
                    <DetailField label="Statut">{canManage ? <select aria-label="Statut de la tâche" value={task.status} onChange={(event) => onStatus(task, event.target.value)} className="form-control !py-2 text-sm">{columns.map((column) => <option key={column.key} value={column.key}>{column.label}</option>)}</select> : <span>{statusLabel}</span>}</DetailField>
                    <DetailField label="Date limite"><span>{dateLabel(task.due_date)}</span></DetailField>
                </div>

                <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 sm:p-6">
                    <h3 className="text-sm font-bold text-[#0C204D]">Description</h3>
                    <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">{task.description || 'Aucune description renseignée.'}</p>
                </section>
            </div>

            <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:px-8">
                <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100">Fermer</button>
                {canManage && <>
                    <button type="button" onClick={onEdit} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Pencil size={15} /> Modifier</button>
                    <ConfirmDeleteModal task={task} onDeleted={onDeleted} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50" iconSize={15} />
                </>}
            </footer>
        </section>
    </div>;
}
function DetailField({ label, children }) {
    return <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4">
        <p className="text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">{label}</p>
        <div className="mt-2 text-sm font-semibold text-slate-700">{children}</div>
    </div>;
}
function EmptyState() { return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><CheckCheck size={22} /></span><h2 className="mt-4 text-sm font-bold text-[#0C204D]">Aucune tâche trouvée</h2><p className="mt-1 text-xs text-slate-400">Essayez d’ajuster vos filtres ou créez une nouvelle tâche.</p></div>; }
function Field({ label, error, children }) { return <label className="block text-xs font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-[11px] font-medium text-rose-600">{error}</span>}</label>; }
