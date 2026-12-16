import InputError from '@/Components/InputError';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, KeyRound, Mail, UserRound } from 'lucide-react';

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm({ name: '', email: '', password: '', password_confirmation: '' });
    const submit = (event) => {
        event.preventDefault();
        post(route('register'), { onFinish: () => reset('password', 'password_confirmation') });
    };

    return <GuestLayout>
        <Head title="Créer un compte" />
        <div className="mb-6"><span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><UserRound size={20} /></span><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Nouveau collaborateur</p><h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0C204D]">Créer un compte</h2><p className="mt-1.5 text-xs leading-5 text-slate-500">Inscrivez-vous pour commencer à organiser vos tâches.</p></div>
        <form onSubmit={submit} className="space-y-4">
            <Field label="Nom complet" error={errors.name}><span className="relative block"><UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus autoComplete="name" required value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="Votre nom" className="form-control !pl-9" /></span></Field>
            <Field label="Adresse e-mail" error={errors.email}><span className="relative block"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="email" autoComplete="username" required value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="vous@entreprise.com" className="form-control !pl-9" /></span></Field>
            <Field label="Mot de passe" error={errors.password}><span className="relative block"><KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="password" autoComplete="new-password" required value={data.password} onChange={(e) => setData('password', e.target.value)} placeholder="8 caractères minimum" className="form-control !pl-9" /></span></Field>
            <Field label="Confirmer le mot de passe" error={errors.password_confirmation}><span className="relative block"><KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="password" autoComplete="new-password" required value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} placeholder="Répétez le mot de passe" className="form-control !pl-9" /></span></Field>
            <button disabled={processing} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 disabled:opacity-60">Créer mon compte <ArrowRight size={17} /></button>
        </form>
        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">Vous avez déjà un compte ? <Link href={route('login')} className="font-semibold text-[#2563EB]">Se connecter</Link></p>
    </GuestLayout>;
}

function Field({ label, error, children }) { return <label className="block text-xs font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-[11px] text-rose-600">{error}</span>}</label>; }
