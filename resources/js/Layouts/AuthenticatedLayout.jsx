import { Link, usePage } from '@inertiajs/react';
import {
    Activity, Archive, CheckSquare2, ChevronDown, FolderKanban, LayoutDashboard, MessageCircle,
    FileText, LogOut, Menu, Plus, Settings2, ShieldCheck, UsersRound, X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const initials = (name = '', role = '') => {
    const parts = name.split(/\s+/).filter(Boolean);
    if (role === 'admin') return `${parts[0]?.[0] ?? ''}A`.toUpperCase();

    return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
};

export default function AuthenticatedLayout({ children }) {
    const { user } = usePage().props.auth;
    const { flash, unreadMessages: sharedUnreadMessages = 0 } = usePage().props;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [unreadMessages, setUnreadMessages] = useState(sharedUnreadMessages);
    const [messageNotice, setMessageNotice] = useState('');
    const previousUnreadMessages = useRef(sharedUnreadMessages);
    useEffect(() => {
        setUnreadMessages(sharedUnreadMessages);
        previousUnreadMessages.current = sharedUnreadMessages;
    }, [sharedUnreadMessages]);
    useEffect(() => {
        let mounted = true;
        const pollUnreadMessages = async () => {
            try {
                const response = await fetch(route('messages.unread-count'), {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (response.ok && mounted) {
                    const data = await response.json();
                    const nextUnreadCount = data.unread_count ?? 0;
                    if (nextUnreadCount > previousUnreadMessages.current) {
                        setMessageNotice('Vous avez reçu un nouveau message.');
                    }
                    previousUnreadMessages.current = nextUnreadCount;
                    setUnreadMessages(nextUnreadCount);
                }
            } catch {
                // The next polling pass will refresh the sidebar count.
            }
        };
        pollUnreadMessages();
        const interval = window.setInterval(pollUnreadMessages, 15000);

        return () => {
            mounted = false;
            window.clearInterval(interval);
        };
    }, []);
    useEffect(() => {
        if (!messageNotice) return undefined;
        const timeout = window.setTimeout(() => setMessageNotice(''), 6000);
        return () => window.clearTimeout(timeout);
    }, [messageNotice]);
    const nav = [
        { label: 'Vue générale', href: route('dashboard'), active: route().current('dashboard'), icon: LayoutDashboard, section: 'ESPACE DE TRAVAIL' },
        { label: 'Mes tâches', href: route('tasks.index'), active: route().current('tasks.*'), icon: CheckSquare2 },
        { label: 'Projets', href: route('projects.index'), active: route().current('projects.*'), icon: FolderKanban },
        { label: 'Messages', href: route('messages.index'), active: route().current('messages.*'), icon: MessageCircle },
        ...(user.role === 'collaborator' ? [{ label: 'Mes rapports', href: route('reports.index'), active: route().current('reports.*'), icon: FileText }] : []),
        { label: 'Historique', href: route('history.index'), active: route().current('history.*'), icon: Archive },
        ...(user.role === 'admin' ? [
            { label: 'Équipe', href: route('admin.collaborators.index'), active: route().current('admin.collaborators.*'), icon: UsersRound, section: 'ADMINISTRATION' },
            { label: 'Utilisateurs', href: route('admin.users.index'), active: route().current('admin.users.*'), icon: ShieldCheck },
        ] : []),
    ];

    return (
        <div className="min-h-screen bg-[#F5F7FB] text-slate-800">
            {mobileOpen && <button aria-label="Fermer le menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" />}
            <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-[#0C204D] text-white transition-transform duration-200 md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
                    <Link href={route('dashboard')} className="flex items-center gap-3" onClick={() => setMobileOpen(false)}>
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] shadow-lg shadow-blue-950/30"><Activity size={21} strokeWidth={2.5} /></span>
                        <span><span className="block text-[15px] font-bold tracking-wide">CARREZ</span><span className="block text-[11px] text-blue-200/75">TASK MANAGER</span></span>
                    </Link>
                    <button className="rounded-lg p-2 text-blue-100 md:hidden" aria-label="Fermer" onClick={() => setMobileOpen(false)}><X size={19} /></button>
                </div>

                <div className="px-4 pt-6">
                    <div className="mb-2 px-3 text-[10px] font-bold tracking-[0.16em] text-blue-200/55">{nav[0].section}</div>
                    <nav className="space-y-1">
                        {nav.map(({ label, href, active, icon: Icon, section }, index) => <div key={label}>
                            {section && index > 0 && <div className="mb-2 mt-7 px-3 text-[10px] font-bold tracking-[0.16em] text-blue-200/55">{section}</div>}
                            <Link href={href} onClick={() => setMobileOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium transition ${active ? 'bg-[#2563EB] text-white shadow-lg shadow-blue-950/20' : 'text-blue-100/75 hover:bg-white/8 hover:text-white'}`}>
                                <Icon size={18} strokeWidth={active ? 2.3 : 1.8} /><span>{label}</span>{label === 'Mes tâches' && <span className="ml-auto rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-blue-100">Kanban</span>}{label === 'Messages' && unreadMessages > 0 && <span className="ml-auto min-w-5 rounded-full bg-rose-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">{unreadMessages > 99 ? '99+' : unreadMessages}</span>}
                            </Link>
                        </div>)}
                    </nav>
                </div>

                <div className="mt-auto p-4">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-400/15 text-blue-200"><ShieldCheck size={18} /></div>
                        <p className="text-xs font-semibold">Espace sécurisé</p>
                         <p className="mt-1 text-[11px] leading-5 text-blue-100/55">Vos échanges restent visibles uniquement par leurs participants.</p>
                    </div>
                    <p className="mt-5 px-2 text-[10px] text-blue-100/35">CARREZ TASK MANAGER · V1.0</p>
                </div>
            </aside>

            <div className="min-h-screen md:pl-[260px]">
                <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-5 backdrop-blur md:px-8">
                    <div className="flex items-center gap-3">
                        <button aria-label="Ouvrir le menu" onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 p-2 text-slate-600 md:hidden"><Menu size={19} /></button>
                        <div className="hidden items-center gap-2 text-xs text-slate-400 sm:flex"><span>Espace de travail</span><span>/</span><span className="font-semibold text-slate-600">{nav.find((item) => item.active)?.label ?? 'Carrez'}</span></div>
                    </div>
                    <div className="flex items-center gap-3 sm:gap-5">
                        {user.role !== 'admin' && <Link href={route('tasks.index')} className="hidden items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700 sm:inline-flex"><Plus size={16} /> Nouvelle tâche</Link>}
                        <span className="h-8 w-px bg-slate-200" />
                        <div className="relative">
                            <button onClick={() => setProfileOpen(!profileOpen)} className="flex items-center gap-2.5 rounded-xl p-1.5 pr-0.5 text-left hover:bg-slate-50">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0C204D] text-xs font-bold text-white">{initials(user.name, user.role)}</span>
                                <span className="hidden sm:block"><span className="block max-w-36 truncate text-xs font-semibold text-slate-800">{user.name}</span><span className="mt-0.5 block text-[10px] text-slate-400">{user.role === 'admin' ? 'Administrateur' : 'Collaborateur'}</span></span>
                                <ChevronDown size={15} className="ml-1 text-slate-400" />
                            </button>
                            {profileOpen && <><button aria-label="Fermer le menu profil" className="fixed inset-0 z-20 cursor-default" onClick={() => setProfileOpen(false)} /><div className="absolute right-0 z-30 mt-3 w-56 rounded-2xl border border-slate-100 bg-white p-2 shadow-xl shadow-slate-900/10">
                                <div className="border-b border-slate-100 px-3 py-2.5"><p className="truncate text-xs font-semibold">{user.name}</p><p className="truncate text-[11px] text-slate-400">{user.email}</p></div>
                                <Link href={route('profile.edit')} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs text-slate-600 hover:bg-slate-50"><Settings2 size={15} /> Mon profil</Link>
                                <Link href={route('logout')} method="post" as="button" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs text-rose-600 hover:bg-rose-50"><LogOut size={15} /> Déconnexion</Link>
                            </div></>}
                        </div>
                    </div>
                </header>
                <main className="mx-auto max-w-[1500px] px-5 py-7 md:px-8 md:py-9">
                    {flash?.success && <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><ShieldCheck size={17} />{flash.success}</div>}
                    {children}
                </main>
            </div>
            {messageNotice && <div role="status" className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-700 shadow-xl"><MessageCircle size={16} className="shrink-0 text-[#2563EB]" /><span className="flex-1">{messageNotice}</span><Link href={route('messages.index')} onClick={() => setMessageNotice('')} className="font-bold text-[#2563EB] hover:text-blue-800">Ouvrir</Link><button type="button" aria-label="Fermer la notification" onClick={() => setMessageNotice('')} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={13} /></button></div>}
        </div>
    );
}
