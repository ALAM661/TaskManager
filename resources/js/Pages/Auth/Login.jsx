import InputError from '@/Components/InputError';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import GuestLayout from '@/Layouts/GuestLayout';

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors, reset } = useForm({ email: '', password: '', remember: false });
    const submit = (event) => {
        event.preventDefault();
        post(route('login'), { onFinish: () => reset('password') });
    };

    return <GuestLayout>
        <Head title="Connexion" />
        <div className="mb-8">
            <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><KeyRound size={22} /></span>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Ravi de vous revoir</p>
            <h2 className="mt-2 text-[28px] font-bold tracking-tight text-[#0C204D]">Connectez-vous</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Accédez à vos tâches et reprenez là où vous en étiez.</p>
        </div>
        {status && <div className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{status}</div>}
        <form onSubmit={submit} className="space-y-5">
            <label className="block text-sm font-semibold text-slate-700">Adresse e-mail
                <span className="relative mt-2 block"><Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus type="email" autoComplete="username" required value={data.email} onChange={(event) => setData('email', event.target.value)} placeholder="vous@entreprise.com" className="form-control !pl-10" /></span>
                <InputError message={errors.email} className="mt-1.5" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Mot de passe
                <span className="relative mt-2 block"><KeyRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input type="password" autoComplete="current-password" required value={data.password} onChange={(event) => setData('password', event.target.value)} placeholder="Votre mot de passe" className="form-control !pl-10" /></span>
                <InputError message={errors.password} className="mt-1.5" />
            </label>
            <div className="flex items-center justify-between gap-3 text-xs">
                <label className="flex items-center gap-2 text-slate-500"><input type="checkbox" checked={data.remember} onChange={(event) => setData('remember', event.target.checked)} className="rounded border-slate-300 text-[#2563EB] focus:ring-blue-500" />Se souvenir de moi</label>
                {canResetPassword && <Link href={route('password.request')} className="font-semibold text-[#2563EB] hover:text-blue-800">Mot de passe oublié ?</Link>}
            </div>
            <button disabled={processing} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 disabled:opacity-60">{processing ? 'Connexion…' : 'Se connecter'}<ArrowRight size={17} /></button>
        </form>
        <p className="mt-7 border-t border-slate-100 pt-6 text-center text-sm text-slate-500">Pas encore de compte ? <Link href={route('register')} className="font-semibold text-[#2563EB] hover:text-blue-800">Créer un compte</Link></p>
    </GuestLayout>;
}
