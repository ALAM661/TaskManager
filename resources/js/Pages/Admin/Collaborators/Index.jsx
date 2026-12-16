import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ConfirmUserDeleteModal from '@/Components/ConfirmUserDeleteModal';
import Toast from '@/Components/Toast';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Activity, ArrowDownToLine, ArrowRight, BriefcaseBusiness, CalendarDays, Check, CheckCircle2, CircleDashed,
    Clock3, Filter, FolderKanban, ListChecks, MoreVertical, Pencil, Search, SlidersHorizontal,
    FileText, ShieldCheck, ShieldOff, Trash2, UsersRound, X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

const gradients = [
    'from-[#0C204D] via-[#174384] to-[#2563EB]',
    'from-violet-700 via-violet-600 to-fuchsia-500',
    'from-cyan-700 via-sky-600 to-blue-500',
    'from-emerald-700 via-teal-600 to-cyan-500',
    'from-indigo-700 via-blue-700 to-sky-500',
    'from-rose-700 via-rose-600 to-orange-400',
];

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

export default function CollaboratorsIndex({ collaborators, projects, filters, stats, today, matchingCollaboratorIds = [] }) {
    const currentUser = usePage().props.auth.user;
    const [criteria, setCriteria] = useState(filters);
    const [search, setSearch] = useState('');
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [reportDates, setReportDates] = useState({});
    const [openMenu, setOpenMenu] = useState(null);
    const [deletingUser, setDeletingUser] = useState(null);
    const [toast, setToast] = useState('');

    const apply = (event) => {
        event.preventDefault();
        setFiltersOpen(false);
        const params = Object.fromEntries(Object.entries(criteria).filter(([, value]) => value !== '' && value !== null && value !== undefined));
        router.get(route('admin.collaborators.index'), params, { preserveState: true, preserveScroll: true, replace: true });
    };
    const clear = () => {
        const next = { user_id: '', project_id: '', status: '', date_from: '', date_to: '' };
        setCriteria(next);
        setSearch('');
        setFiltersOpen(false);
        router.get(route('admin.collaborators.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };
    const toggleStatus = (user) => router.patch(route('admin.users.status', user.id), { is_active: !user.is_active }, {
        preserveScroll: true,
        onSuccess: () => setToast(user.is_active ? 'Compte désactivé.' : 'Compte réactivé.'),
    });
    const visibleCollaborators = useMemo(() => {
        const normalizedSearch = search.trim().toLocaleLowerCase('fr-FR');
        const selectedProject = projects.find((project) => String(project.id) === String(criteria.project_id));
        const activityFilterActive = Boolean(criteria.status || criteria.date_from || criteria.date_to);

        return collaborators.filter((user) => {
            const matchesSearch = !normalizedSearch || `${user.name} ${user.email}`.toLocaleLowerCase('fr-FR').includes(normalizedSearch);
            const matchesUser = !criteria.user_id || String(user.id) === String(criteria.user_id);
            const matchesProject = !criteria.project_id || Number(selectedProject?.user_id) === Number(user.id);
            const hasMatchingTasks = matchingCollaboratorIds.some((id) => Number(id) === Number(user.id));
            const keepEmptySelectedProfile = Boolean(criteria.user_id || criteria.project_id);
            const matchesActivity = !activityFilterActive || hasMatchingTasks || keepEmptySelectedProfile;

            return matchesSearch && matchesUser && matchesProject && matchesActivity;
        });
    }, [collaborators, criteria, matchingCollaboratorIds, projects, search]);

    return <AuthenticatedLayout>
        <Head title="Équipe" />
        <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Espace administrateur</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Équipe</h1><p className="mt-2 text-sm text-slate-500">Profils, projets et progression réelle des collaborateurs.</p></div>
            <Link href={route('admin.users.index')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-[#2563EB]"><ShieldCheck size={17} /> Gestion des comptes</Link>
        </div>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Summary icon={UsersRound} label="Membres de l’équipe" value={stats.collaborators} tone="blue" />
            <Summary icon={BriefcaseBusiness} label="Projets" value={stats.projects} tone="violet" />
            <Summary icon={Activity} label="Tâches actives" value={stats.active_tasks} tone="amber" />
            <Summary icon={CheckCircle2} label="Travaux réalisés" value={stats.completed_tasks} tone="green" />
            <Summary icon={Trash2} label="Tâches supprimées" value={stats.deleted_tasks} tone="rose" />
        </section>

        <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]">
            <div className="flex items-center gap-3 p-3 sm:p-4">
                <label className="relative block min-w-0 flex-1"><span className="sr-only">Rechercher un collaborateur par nom, prénom ou e-mail</span><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher par nom, prénom ou e-mail…" className="form-control !rounded-xl !border-slate-200 !bg-slate-50/70 !py-3 !pl-10 text-sm placeholder:text-slate-400 focus:!border-blue-300 focus:!bg-white" /></label>
                <button type="button" aria-expanded={filtersOpen} aria-controls="collaborator-advanced-filters" onClick={() => setFiltersOpen(!filtersOpen)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${filtersOpen ? 'border-blue-200 bg-blue-50 text-[#2563EB]' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-[#2563EB]'}`}><SlidersHorizontal size={17} /> Filtres</button>
            </div>
            {filtersOpen && <div id="collaborator-advanced-filters" className="border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:px-5 sm:py-5"><form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(3,minmax(150px,1fr))_repeat(2,minmax(145px,1fr))_auto]">
                <Field label="Collaborateur"><select value={criteria.user_id} onChange={(event) => setCriteria({ ...criteria, user_id: event.target.value, project_id: '' })} className="form-control !bg-white !py-2"><option value="">Toute l’équipe</option>{collaborators.map((user) => <option key={user.id} value={user.id}>{user.name}{!user.is_active ? ' · Désactivé' : ''}</option>)}</select></Field>
                <Field label="Projet"><select value={criteria.project_id} onChange={(event) => setCriteria({ ...criteria, project_id: event.target.value })} className="form-control !bg-white !py-2"><option value="">Tous les projets</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></Field>
                <Field label="Statut"><select value={criteria.status} onChange={(event) => setCriteria({ ...criteria, status: event.target.value })} className="form-control !bg-white !py-2"><option value="">Tous les statuts</option><option value="todo">À traiter</option><option value="in_progress">En cours</option><option value="done">Travaux réalisés</option><option value="deleted">Supprimées</option></select></Field>
                <Field label="Date de début"><input type="date" value={criteria.date_from} onChange={(event) => setCriteria({ ...criteria, date_from: event.target.value })} className="form-control !bg-white !py-2" /></Field>
                <Field label="Date de fin"><input type="date" value={criteria.date_to} onChange={(event) => setCriteria({ ...criteria, date_to: event.target.value })} className="form-control !bg-white !py-2" /></Field>
                <div className="flex gap-2"><button className="inline-flex h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C204D] px-4 text-xs font-semibold text-white transition hover:bg-[#173366]"><Filter size={15} /> Appliquer</button><button type="button" onClick={clear} className="inline-flex h-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-500 transition hover:bg-slate-100">Réinitialiser</button></div>
            </form></div>}
        </section>

        <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-[#0C204D]">Équipe</h2><p className="mt-1 text-xs text-slate-500">Ouvrez un profil pour consulter ses projets, ses tâches et son historique.</p></div><span className="text-xs font-medium text-slate-400">{visibleCollaborators.length} profil{visibleCollaborators.length === 1 ? '' : 's'}</span></div>
            {visibleCollaborators.length ? <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">{visibleCollaborators.map((user, index) => {
                const todo = Number(user.todo_tasks_count ?? 0);
                const inProgress = Number(user.in_progress_tasks_count ?? 0);
                const completed = Number(user.completed_tasks_count ?? 0);
                const total = todo + inProgress + completed;
                const remaining = todo + inProgress;
                const progress = total ? Math.round((completed / total) * 100) : 0;
                const selectedReportDate = reportDates[user.id] ?? today;
                const selectedReport = user.daily_reports?.find((report) => report.report_date?.slice(0, 10) === selectedReportDate);
                const menuOpen = openMenu === user.id;

                return <article key={user.id} className={`group relative z-0 flex h-full flex-col overflow-visible rounded-[26px] border border-slate-200/80 bg-white shadow-[0_8px_30px_-20px_rgba(15,23,42,.35)] transition duration-200 hover:z-20 hover:-translate-y-1 hover:shadow-xl ${menuOpen ? 'z-30' : ''}`}>
                    <header className={`relative h-[132px] shrink-0 rounded-t-[26px] bg-gradient-to-br ${gradients[index % gradients.length]} px-5 py-5 text-white`}>
                        <span className="absolute -right-7 -top-14 h-40 w-40 rounded-full border border-white/15" /><span className="absolute right-8 top-10 h-24 w-24 rounded-full border border-white/15" />
                        <div className="relative flex items-start gap-3.5 pr-8">
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-base font-bold shadow-sm backdrop-blur">{initials(user.name)}</span>
                            <div className="flex min-w-0 flex-1 items-start gap-2"><div className="min-w-0 flex-1"><h3 className="line-clamp-2 min-h-10 break-words text-base font-bold leading-5">{user.name}</h3><p className="mt-1.5 truncate text-xs text-white/75">{user.email}</p><p className="mt-1 text-[10px] font-medium text-white/60">Collaborateur</p></div><span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${user.is_active ? 'bg-emerald-300/20 text-emerald-50' : 'bg-white/15 text-white/75'}`}>{user.is_active ? 'Actif' : 'Désactivé'}</span></div>
                        </div>
                        <div className="absolute right-4 top-4 z-30"><button type="button" title="Actions du compte" aria-label={`Actions du compte de ${user.name}`} aria-expanded={menuOpen} onClick={() => setOpenMenu(menuOpen ? null : user.id)} className="rounded-xl border border-white/15 bg-white/10 p-2 text-white transition hover:bg-white/20"><MoreVertical size={17} /></button>
                            {menuOpen && <div className="absolute right-0 top-11 z-40 w-56 overflow-hidden rounded-xl border border-slate-100 bg-white p-1.5 text-slate-700 shadow-xl shadow-slate-900/15">
                                <Link href={route('admin.collaborators.show', user.id)} onClick={() => setOpenMenu(null)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-slate-50"><ArrowRight size={14} className="text-blue-600" /> Consulter le profil</Link>
                                <Link href={route('admin.users.index', { edit: user.id })} onClick={() => setOpenMenu(null)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium hover:bg-slate-50"><Pencil size={14} className="text-blue-600" /> Modifier le compte</Link>
                                <button type="button" onClick={() => { setOpenMenu(null); toggleStatus(user); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium hover:bg-amber-50">{user.is_active ? <ShieldOff size={14} className="text-amber-600" /> : <Check size={14} className="text-emerald-600" />}{user.is_active ? 'Désactiver le compte' : 'Réactiver le compte'}</button>
                                {Number(user.id) !== Number(currentUser.id) && <><div className="my-1 border-t border-slate-100" /><button type="button" onClick={() => setDeletingUser(user)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"><Trash2 size={14} /> Supprimer définitivement</button></>}
                            </div>}
                        </div>
                    </header>

                    <div className="flex flex-1 flex-col p-5">
                        <div className="grid grid-cols-2 gap-2.5"><Metric icon={FolderKanban} label="Projets" value={user.projects_count} /><Metric icon={ListChecks} label="Total des tâches" value={total} /></div>
                        <div className="mt-4 grid grid-cols-3 gap-2"><StatusMetric icon={CircleDashed} label="À faire" value={todo} tone="slate" /><StatusMetric icon={Clock3} label="En cours" value={inProgress} tone="blue" /><StatusMetric icon={CheckCircle2} label="Réalisées" value={completed} tone="green" /></div>
                        <div className="mt-5 flex items-center gap-4 rounded-2xl bg-slate-50 p-4"><ProgressRing value={progress} name={user.name} /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-[#0C204D]">Progression réelle</p><p className="mt-1 text-xs leading-5 text-slate-500">{completed} tâche{completed === 1 ? '' : 's'} réalisée{completed === 1 ? '' : 's'} sur {total}.</p><p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700"><Activity size={13} />{remaining} restante{remaining === 1 ? '' : 's'}</p></div></div>
                        <div className="mt-4 flex min-h-[132px] flex-col rounded-2xl border border-slate-100 bg-white p-3.5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs font-bold text-[#0C204D]"><FileText size={15} className="text-[#2563EB]" /> Rapport de travail</div><label className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500"><span className="sr-only">Choisir la date du rapport de {user.name}</span><CalendarDays size={13} className="text-slate-400" /><input aria-label={`Choisir la date du rapport de ${user.name}`} type="date" value={selectedReportDate} onChange={(event) => setReportDates({ ...reportDates, [user.id]: event.target.value })} className="w-[132px] rounded-lg border-slate-200 px-2 py-1 text-[10px] text-slate-600 focus:border-blue-400 focus:ring-blue-400" /></label></div>{selectedReport ? <><p className="mt-2 truncate text-xs font-semibold text-slate-700" title={selectedReport.title}>{selectedReport.title}</p><p className="mt-1 truncate text-[10px] text-slate-400" title={selectedReport.original_name}>{selectedReport.original_name}</p><div className="mt-auto flex items-center justify-end gap-1.5 pt-2"><a href={route('reports.view', selectedReport.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[10px] font-semibold text-[#2563EB] hover:bg-blue-100">Voir PDF</a><a href={route('reports.download', selectedReport.id)} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"><ArrowDownToLine size={12} /> Télécharger</a></div></> : <p className="mt-auto flex items-center gap-2 pt-3 text-xs font-medium text-slate-400"><span className="h-2 w-2 rounded-full bg-slate-300" />Aucun rapport déposé pour cette date</p>}</div>
                        <Link href={route('admin.collaborators.show', user.id)} className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0C204D] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173366] focus:outline-none focus:ring-4 focus:ring-blue-100">Voir le profil<ArrowRight size={16} className="transition group-hover:translate-x-0.5" /></Link>
                    </div>
                </article>;
            })}</div> : <Empty title="Aucun collaborateur trouvé" detail="Modifiez la recherche ou les filtres pour afficher des profils." />}
        </section>
        <ConfirmUserDeleteModal user={deletingUser} onClose={() => setDeletingUser(null)} onDeleted={(user) => setToast(`Compte de ${user.name} supprimé. Ses données sont conservées.`)} />
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function ProgressRing({ value, name }) {
    return <div role="progressbar" aria-label={`Progression de ${name}`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={value} className="relative h-[76px] w-[76px] shrink-0 rounded-full p-[6px]" style={{ background: `conic-gradient(#2563EB ${value * 3.6}deg, #E2E8F0 0deg)` }}><div className="flex h-full w-full items-center justify-center rounded-full bg-white text-lg font-bold text-[#0C204D]">{value}<span className="text-[10px]">%</span></div></div>;
}

function Metric({ icon: Icon, label, value }) {
    return <div className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white px-3 py-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]"><Icon size={15} /></span><div className="min-w-0"><p className="text-sm font-bold text-[#0C204D]">{value}</p><p className="truncate text-[10px] text-slate-400">{label}</p></div></div>;
}

function StatusMetric({ icon: Icon, label, value, tone }) {
    const tones = { slate: 'bg-slate-100 text-slate-600', blue: 'bg-blue-50 text-blue-700', green: 'bg-emerald-50 text-emerald-700' };
    return <div className="rounded-xl bg-slate-50 px-2.5 py-3 text-center"><Icon size={15} className={`mx-auto ${tones[tone].split(' ')[1]}`} /><p className="mt-1.5 text-base font-bold text-[#0C204D]">{value}</p><p className="mt-0.5 text-[9px] leading-3 text-slate-400">{label}</p></div>;
}

function Summary({ icon: Icon, label, value, tone }) {
    const tones = { blue: 'bg-blue-50 text-blue-600', violet: 'bg-violet-50 text-violet-600', amber: 'bg-amber-50 text-amber-600', green: 'bg-emerald-50 text-emerald-600', rose: 'bg-rose-50 text-rose-600' };
    return <article className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={18} /></span><div><p className="text-xl font-bold text-[#0C204D]">{value}</p><p className="text-[10px] text-slate-400">{label}</p></div></article>;
}

function Field({ label, children }) { return <label className="block text-[11px] font-semibold text-slate-500">{label}{children}</label>; }
function Empty({ title, detail }) { return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><Search size={22} className="mx-auto text-slate-300" /><h3 className="mt-3 text-sm font-semibold text-slate-600">{title}</h3><p className="mt-1 text-xs text-slate-400">{detail}</p></div>; }
