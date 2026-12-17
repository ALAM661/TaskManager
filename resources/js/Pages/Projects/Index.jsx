import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowUpRight, CalendarDays, Clock3, FolderKanban, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const empty = (today) => ({ name: '', description: '', start_date: today, due_date: '' });
const palette = [
    'from-blue-600 to-indigo-700', 'from-violet-500 to-indigo-700', 'from-cyan-600 to-blue-700',
    'from-indigo-500 to-blue-700', 'from-sky-500 to-indigo-700', 'from-blue-700 to-[#0C204D]',
];
const dateLabel = (date) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'À définir';
const normalizeSearch = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
const durationLabel = (start, end, today) => {
    if (!start) return 'Durée à définir';
    const from = new Date(`${start.slice(0, 10)}T00:00:00Z`);
    const to = new Date(`${(end || today).slice(0, 10)}T00:00:00Z`);
    const difference = Math.round((to - from) / 86400000);
    if (end) {
        if (difference < 0) return 'Vérifier les dates';
        const days = difference + 1;
        return `${days} jour${days === 1 ? '' : 's'}`;
    }
    if (difference < 0) return `Démarre dans ${Math.abs(difference)} jour${Math.abs(difference) === 1 ? '' : 's'}`;
    if (difference === 0) return 'Démarre aujourd’hui';
    return `${difference} jour${difference === 1 ? '' : 's'} écoulé${difference === 1 ? '' : 's'}`;
};

export default function ProjectsIndex({ projects, today }) {
    const currentUser = usePage().props.auth.user;
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const { data, setData, post, patch, processing, errors, reset } = useForm(empty(today));
    const normalizedSearch = normalizeSearch(searchTerm.trim());
    const filteredProjects = normalizedSearch
        ? projects.filter((project) => normalizeSearch(`${project.name} ${project.description ?? ''}`).includes(normalizedSearch))
        : projects;
    const hasSearch = searchTerm.trim().length > 0;
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('create') === '1') {
            setShowForm(true);
            params.delete('create');
            const query = params.toString();
            window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        }
    }, []);
    const openCreate = () => { setEditing(null); reset(); setData(empty(today)); setShowForm(true); };
    const openEdit = (project) => { setEditing(project); setData({ name: project.name, description: project.description ?? '', start_date: project.start_date?.slice(0, 10) ?? '', due_date: project.due_date?.slice(0, 10) ?? '' }); setShowForm(true); };
    const close = () => { setShowForm(false); setEditing(null); reset(); };
    const submit = (event) => { event.preventDefault(); const options = { onSuccess: close }; editing ? patch(route('projects.update', editing.id), options) : post(route('projects.store'), options); };

    return <AuthenticatedLayout>
        <Head title="Projets" />
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Organisation</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Projets</h1><p className="mt-2 text-sm text-slate-500">Un espace clair pour chaque objectif et chaque équipe.</p></div><button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><Plus size={18} /> Nouveau projet</button></div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500"><span className="font-bold text-slate-700">{filteredProjects.length}</span> {hasSearch ? `résultat${filteredProjects.length === 1 ? '' : 's'} sur ${projects.length} projet${projects.length === 1 ? '' : 's'}` : `projet${projects.length === 1 ? '' : 's'}`}</p>
            <div className="flex flex-wrap items-center gap-3">
                <label className="relative block w-full min-w-[220px] sm:w-64">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Nom ou description" aria-label="Rechercher un projet par nom ou description" className="form-control !py-2 !pl-9" />
                </label>
                <button type="button" onClick={() => setSearchTerm('')} disabled={!searchTerm} className="inline-flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><X size={14} /> Réinitialiser</button>
                <span className="inline-flex items-center gap-2 text-xs text-slate-400"><FolderKanban size={15} /> Vos espaces de travail</span>
            </div>
        </div>
          {filteredProjects.length === 0 ? projects.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><FolderKanban size={24} /></span><h2 className="mt-4 text-base font-bold text-[#0C204D]">Aucun projet pour l’instant</h2><p className="mt-1 text-sm text-slate-400">Créez un projet pour commencer à organiser vos tâches.</p><button onClick={openCreate} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white"><Plus size={15} /> Créer mon premier projet</button></div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><Search size={22} /></span><h2 className="mt-4 text-base font-bold text-[#0C204D]">Aucun projet trouvé</h2><p className="mt-1 text-sm text-slate-400">Essayez un autre nom ou une autre description.</p><button type="button" onClick={() => setSearchTerm('')} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white"><X size={14} /> Réinitialiser la recherche</button></div> : <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{filteredProjects.map((project, index) => <article key={project.id} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.22)] transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className={`relative h-[112px] overflow-hidden bg-gradient-to-br ${palette[index % palette.length]} px-5 py-4`}><span className="absolute -right-7 -top-14 h-44 w-44 rounded-full border border-white/15" /><span className="absolute right-8 top-10 h-24 w-24 rounded-full border border-white/15" /><div className="relative flex items-start justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-white backdrop-blur"><FolderKanban size={20} /></span>{project.user_id === currentUser.id && <button title="Modifier le projet" onClick={() => openEdit(project)} className="rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white"><MoreHorizontal size={19} /></button>}</div></div>
                <div className="p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-base font-bold text-[#0C204D]">{project.name}</h2>{project.user_id !== currentUser.id && <p className="mt-1 text-[10px] text-slate-400">Responsable : {project.user?.name ?? project.owner_name ?? 'Compte supprimé'}</p>}</div><span className="shrink-0 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-semibold text-[#2563EB]">{project.tasks_count} tâche{project.tasks_count === 1 ? '' : 's'}</span></div>
                <p className="mt-3 min-h-[38px] text-xs leading-5 text-slate-500">{project.description || 'Aucune description pour le moment.'}</p>
                <div className="mt-4 border-t border-slate-100 pt-4"><div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] text-slate-500"><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-slate-400" />Début · {dateLabel(project.start_date)}</span><span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-slate-400" />Limite · {dateLabel(project.due_date)}</span><span className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB]"><Clock3 size={13} />{durationLabel(project.start_date, project.due_date, today)}</span></div><div className="mt-3 flex items-center justify-end gap-1">{project.user_id === currentUser.id && <><button onClick={() => openEdit(project)} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-[#2563EB]" title="Modifier"><Pencil size={14} /></button><button onClick={() => window.confirm(`Supprimer « ${project.name} » ? Les tâches associées seront conservées sans projet.`) && router.delete(route('projects.destroy', project.id), { preserveScroll: true })} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Supprimer"><Trash2 size={14} /></button></>}<Link href={route('projects.show', project.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-[10px] font-semibold text-[#2563EB] transition hover:bg-blue-100">Ouvrir<ArrowUpRight size={13} /></Link></div></div>
            </div>
        </article>)}</div>}

        {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C204D]/45 p-4 backdrop-blur-[2px]"><form onSubmit={submit} className="w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl sm:p-8"><div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><FolderKanban size={19} /></span><h2 className="text-xl font-bold text-[#0C204D]">{editing ? 'Modifier le projet' : 'Créer un projet'}</h2><p className="mt-1 text-xs text-slate-400">Donnez un nom clair à votre espace de travail.</p></div><button type="button" onClick={close} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
            <div className="space-y-4"><Field label="Nom du projet" error={errors.name}><input required maxLength="255" autoFocus value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="Ex. Refonte du site web" className="form-control" /></Field><Field label="Description" error={errors.description}><textarea rows="4" value={data.description} onChange={(e) => setData('description', e.target.value)} placeholder="Quel est l’objectif de ce projet ?" className="form-control resize-y" /></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Date de début" error={errors.start_date}><input type="date" value={data.start_date} onChange={(e) => setData('start_date', e.target.value)} className="form-control" /></Field><Field label="Date limite" error={errors.due_date}><input type="date" min={data.start_date || undefined} value={data.due_date} onChange={(e) => setData('due_date', e.target.value)} className="form-control" /></Field></div><div className="flex items-center gap-2 rounded-xl bg-blue-50/70 px-3.5 py-3 text-xs text-[#2563EB]"><Clock3 size={15} /><span className="font-semibold">Durée du projet :</span><span>{durationLabel(data.start_date, data.due_date, today)}</span></div></div>
            <div className="mt-7 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={close} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button disabled={processing} className="rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-200 disabled:opacity-50">{editing ? 'Enregistrer' : 'Créer le projet'}</button></div>
        </form></div>}
    </AuthenticatedLayout>;
}

function Field({ label, error, children }) { return <label className="block text-xs font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-[11px] text-rose-600">{error}</span>}</label>; }
