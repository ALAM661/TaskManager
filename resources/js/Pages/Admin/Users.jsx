import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ConfirmUserDeleteModal from '@/Components/ConfirmUserDeleteModal';
import Toast from '@/Components/Toast';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Activity, ArrowRight, Check, CircleUserRound, KeyRound, Mail, Pencil, Plus, Search, ShieldCheck, ShieldOff, Trash2, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const empty = { first_name: '', last_name: '', email: '', role: 'collaborator', password: '' };
const initials = (name = '', role = '') => {
    const parts = name.split(/\s+/).filter(Boolean);
    if (role === 'admin') return `${parts[0]?.[0] ?? ''}A`.toUpperCase();

    return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
};

export default function Users({ users }) {
    const currentUser = usePage().props.auth.user;
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [search, setSearch] = useState('');
    const [deletingUser, setDeletingUser] = useState(null);
    const [toast, setToast] = useState('');
    const { data, setData, post, patch, processing, errors, reset } = useForm(empty);
    const visibleUsers = useMemo(() => users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase())), [users, search]);
    const activeCount = users.filter((user) => user.is_active).length;
    const collaboratorCount = users.filter((user) => user.role === 'collaborator').length;

    const openCreate = () => { setEditing(null); reset(); setShowForm(true); };
    const startEdit = (user) => {
        const parts = user.name.trim().split(/\s+/);
        setEditing(user);
        setData({ first_name: parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0], last_name: parts.length > 1 ? parts.at(-1) : '', email: user.email, role: user.role, password: '' });
        setShowForm(true);
    };
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const editId = params.get('edit');
        if (editId) {
            const user = users.find((item) => String(item.id) === editId);
            if (user) startEdit(user);
            params.delete('edit');
            const query = params.toString();
            window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        }
    }, []);
    const closeForm = () => { setShowForm(false); setEditing(null); reset(); };
    const submit = (event) => {
        event.preventDefault();
        const options = { onSuccess: closeForm };
        if (editing) patch(route('admin.users.update', editing.id), options);
        else post(route('admin.users.store'), options);
    };
    const toggleStatus = (user) => {
        const next = !user.is_active;
        if (next || window.confirm(`Désactiver le compte de ${user.name} ? Sa session sera interrompue et ses tâches resteront conservées.`)) {
            router.patch(route('admin.users.status', user.id), { is_active: next }, { preserveScroll: true });
        }
    };
    const removeUser = (user) => setDeletingUser(user);

    return <AuthenticatedLayout>
        <Head title="Utilisateurs" />
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Espace administrateur</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Équipe & accès</h1><p className="mt-2 text-sm text-slate-500">Gérez les comptes et suivez l’activité de chaque collaborateur.</p></div><button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><Plus size={18} /> Créer un compte</button></div>

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
            <Summary icon={UsersRound} label="Comptes au total" value={users.length} iconClass="bg-blue-50 text-[#2563EB]" />
            <Summary icon={ShieldCheck} label="Comptes actifs" value={activeCount} iconClass="bg-emerald-50 text-emerald-600" />
            <Summary icon={Activity} label="Collaborateurs" value={collaboratorCount} iconClass="bg-violet-50 text-violet-600" />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6"><div><h2 className="text-sm font-bold text-[#0C204D]">Membres de l’équipe</h2><p className="mt-1 text-xs text-slate-400">Consultez les tâches et la progression individuelle.</p></div><label className="relative block w-full sm:max-w-[260px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un membre…" className="form-control !py-2 !pl-9" /></label></div>
            {!visibleUsers.length ? <div className="px-6 py-14 text-center"><UsersRound className="mx-auto text-slate-300" size={27} /><p className="mt-3 text-sm font-semibold text-slate-600">Aucun compte correspondant</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[790px] text-left"><thead><tr className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400"><th className="px-6 py-3.5">Utilisateur</th><th className="px-4 py-3.5">Rôle</th><th className="px-4 py-3.5">Tâches</th><th className="px-4 py-3.5">Progression</th><th className="px-4 py-3.5">Statut</th><th className="px-6 py-3.5 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleUsers.map((user) => {
                const completion = user.tasks_count ? Math.round((user.completed_tasks_count / user.tasks_count) * 100) : 0;
                return <tr key={user.id} className="group transition hover:bg-blue-50/25"><td className="px-6 py-4"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-xl text-[11px] font-bold ${user.role === 'admin' ? 'bg-[#0C204D] text-white' : 'bg-blue-50 text-[#2563EB]'}`}>{initials(user.name, user.role)}</span><div><p className="text-xs font-bold text-[#0C204D]">{user.name}{user.id === currentUser.id && <span className="ml-1.5 text-[9px] font-medium text-slate-400">Vous</span>}</p><p className="mt-1 text-[10px] text-slate-400">{user.email}</p></div></div></td>
                    <td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${user.role === 'admin' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{user.role === 'admin' ? <ShieldCheck size={12} /> : <CircleUserRound size={12} />}{user.role === 'admin' ? 'Administrateur' : 'Collaborateur'}</span></td>
                    <td className="px-4 py-4"><p className="text-xs font-semibold text-slate-700">{user.tasks_count} tâche{user.tasks_count === 1 ? '' : 's'}</p><p className="mt-1 text-[10px] text-slate-400">{user.projects_count} projet{user.projects_count === 1 ? '' : 's'}</p></td>
                    <td className="px-4 py-4"><div className="flex items-center gap-2.5"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${completion}%` }} /></div><span className="text-[10px] font-semibold text-slate-500">{completion}%</span></div><p className="mt-1 text-[9px] text-slate-400">{user.completed_tasks_count} terminée{user.completed_tasks_count === 1 ? '' : 's'}</p></td>
                    <td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${user.is_active ? 'text-emerald-700' : 'text-slate-400'}`}><span className={`h-1.5 w-1.5 rounded-full ${user.is_active ? 'bg-emerald-500' : 'bg-slate-300'}`} />{user.is_active ? 'Actif' : 'Désactivé'}</span></td>
                    <td className="px-6 py-4"><div className="flex justify-end gap-1">{user.role === 'collaborator' ? <Link title="Consulter son espace collaborateur" href={route('admin.collaborators.show', user.id)} className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-[#2563EB]"><ArrowRight size={15} /></Link> : user.id === currentUser.id && <Link title="Mes tâches personnelles" href={route('tasks.index')} className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-[#2563EB]"><ArrowRight size={15} /></Link>}<button title="Modifier" onClick={() => startEdit(user)} className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 hover:text-blue-700"><Pencil size={14} /></button>{user.id !== currentUser.id && <><button title={user.is_active ? 'Désactiver le compte' : 'Réactiver le compte'} onClick={() => toggleStatus(user)} className={`rounded-lg p-2 transition ${user.is_active ? 'text-slate-400 hover:bg-amber-50 hover:text-amber-700' : 'text-emerald-600 hover:bg-emerald-50'}`}>{user.is_active ? <ShieldOff size={15} /> : <Check size={15} />}</button><button title="Supprimer définitivement le compte" onClick={() => removeUser(user)} className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"><Trash2 size={14} /></button></>}</div></td>
                </tr>;
            })}</tbody></table></div>}
            <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3 text-[10px] text-slate-400"><ShieldCheck size={13} /> Les collaborateurs ne peuvent consulter et modifier que leurs propres tâches.</div>
        </section>

        {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C204D]/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="user-form-title"><form onSubmit={submit} className="my-6 w-full max-w-[540px] rounded-[24px] bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><UserRoundPlus size={19} /></span><h2 id="user-form-title" className="text-xl font-bold text-[#0C204D]">{editing ? 'Modifier le compte' : 'Créer un compte'}</h2><p className="mt-1 text-xs text-slate-400">Le collaborateur pourra se connecter immédiatement.</p></div><button type="button" onClick={closeForm} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Prénom" error={errors.first_name}><input autoFocus required value={data.first_name} onChange={(e) => setData('first_name', e.target.value)} placeholder="Prénom" className="form-control" /></Field><Field label="Nom" error={errors.last_name}><input required value={data.last_name} onChange={(e) => setData('last_name', e.target.value)} placeholder="Nom" className="form-control" /></Field></div>
            <div className="mt-4 space-y-4"><Field label="Adresse e-mail" error={errors.email}><span className="relative block"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="email" required value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="prenom@entreprise.com" className="form-control !pl-9" /></span></Field><Field label="Rôle" error={errors.role}><select value={data.role} onChange={(e) => setData('role', e.target.value)} className="form-control"><option value="collaborator">Collaborateur</option><option value="admin">Administrateur</option></select></Field><Field label={editing ? 'Nouveau mot de passe provisoire (facultatif)' : 'Mot de passe provisoire'} error={errors.password}><span className="relative block"><KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="password" required={!editing} minLength="8" value={data.password} onChange={(e) => setData('password', e.target.value)} placeholder={editing ? 'Laisser vide pour conserver' : '8 caractères minimum'} className="form-control !pl-9" /></span></Field></div>
            <div className="mt-7 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={closeForm} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button disabled={processing} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-200 disabled:opacity-50">{editing ? <Pencil size={14} /> : <Plus size={15} />}{editing ? 'Enregistrer' : 'Créer le compte'}</button></div>
        </form></div>}
        <ConfirmUserDeleteModal user={deletingUser} onClose={() => setDeletingUser(null)} onDeleted={(user) => setToast(`Compte de ${user.name} supprimé. Ses données sont conservées.`)} />
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function Summary({ icon: Icon, label, value, iconClass }) { return <article className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}><Icon size={20} /></span><div><p className="text-2xl font-bold tracking-tight text-[#0C204D]">{value}</p><p className="mt-0.5 text-[11px] text-slate-400">{label}</p></div></article>; }
function Field({ label, error, children }) { return <label className="block text-xs font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-[11px] text-rose-600">{error}</span>}</label>; }
