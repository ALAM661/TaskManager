import { Link } from '@inertiajs/react';
import { Activity, CircleCheckBig, Zap } from 'lucide-react';

export default function GuestLayout({ children }) {
    return (
        <div className="min-h-screen bg-[#F5F7FB] lg:grid lg:grid-cols-[1.05fr_.95fr]">
            <section className="relative hidden min-h-screen overflow-hidden bg-[#0C204D] px-12 py-10 text-white lg:flex lg:flex-col xl:px-20">
                <div className="absolute -right-36 -top-32 h-[540px] w-[540px] rounded-full border border-white/10" />
                <div className="absolute -right-14 -top-10 h-[300px] w-[300px] rounded-full border border-white/10" />
                <div className="absolute -bottom-48 -left-28 h-[500px] w-[500px] rounded-full bg-[#2563EB]/20 blur-3xl" />
                <Link href="/" className="relative z-10 inline-flex w-fit items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2563EB]"><Activity size={23} strokeWidth={2.5} /></span>
                    <span><span className="block text-sm font-bold tracking-[0.14em]">CARREZ</span><span className="text-[10px] tracking-[0.18em] text-blue-200/75">TASK MANAGER</span></span>
                </Link>
                <div className="relative z-10 my-auto max-w-xl pb-16">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200/20 bg-white/5 px-3 py-1.5 text-xs text-blue-100"><Zap size={14} className="text-blue-300" />Votre espace de travail, réuni</div>
                    <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">Le travail d’équipe, <span className="text-blue-300">en toute clarté.</span></h1>
                    <p className="mt-6 max-w-lg text-base leading-7 text-blue-100/70">Organisez les projets, suivez les tâches et visualisez l’avancement de votre équipe depuis un espace simple et sécurisé.</p>
                    <div className="mt-10 grid max-w-md grid-cols-2 gap-3">
                        {['Vue Kanban', 'Projets organisés', 'Suivi d’équipe', 'Statistiques réelles'].map((feature) => <div key={feature} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-3 text-xs text-blue-50/85"><CircleCheckBig size={16} className="text-blue-300" />{feature}</div>)}
                    </div>
                </div>
                <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-blue-100/45"><span>Un espace de travail conçu pour avancer.</span><span>© Carrez</span></div>
            </section>
            <section className="flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-8">
                <Link href="/" className="mb-7 inline-flex items-center gap-2.5 text-sm font-bold text-[#0C204D] lg:hidden"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white"><Activity size={19} /></span>Carrez Task Manager</Link>
                <div className="w-full max-w-[440px] rounded-[26px] border border-slate-200/80 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(12,32,77,.25)] sm:p-9">{children}</div>
                <p className="mt-6 text-center text-xs text-slate-400">Connexion sécurisée · Carrez Task Manager</p>
            </section>
        </div>
    );
}
