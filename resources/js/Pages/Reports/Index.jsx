import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Toast from '@/Components/Toast';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowDownToLine, CalendarDays, CheckCircle2, ChevronLeft, FileText, FileUp, LoaderCircle, Pencil, Trash2, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';

const dateLabel = (value) => value
    ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'Date inconnue';

export default function ReportsIndex({ reports, today }) {
    const user = usePage().props.auth.user;
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [dragging, setDragging] = useState(false);
    const [toast, setToast] = useState('');
    const fileInput = useRef(null);
    const formRef = useRef(null);
    const { data, setData, post, patch, processing, errors, progress, reset } = useForm({
        title: '', report_date: today, file: null,
    });

    const resetForm = () => {
        setEditing(null);
        reset();
        if (fileInput.current) fileInput.current.value = '';
    };
    const startReplacement = (report) => {
        setEditing(report);
        setData({ title: report.title, report_date: report.report_date?.slice(0, 10) ?? today, file: null });
        if (fileInput.current) fileInput.current.value = '';
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const submit = (event) => {
        event.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setToast(editing ? 'Rapport remplacé avec succès.' : 'Rapport déposé avec succès.');
                resetForm();
            },
        };
        if (editing) patch(route('reports.update', editing.id), options);
        else post(route('reports.store'), options);
    };
    const setSelectedFile = (file) => {
        if (file) setData('file', file);
    };
    const deleteReport = () => {
        if (!deleting) return;
        router.delete(route('reports.destroy', deleting.id), {
            preserveScroll: true,
            onSuccess: () => {
                setToast('Rapport supprimé.');
                setDeleting(null);
            },
        });
    };

    return <AuthenticatedLayout>
        <Head title="Mes rapports" />
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Espace de travail</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Mes rapports</h1><p className="mt-2 text-sm text-slate-500">Déposez vos comptes rendus PDF et retrouvez l’historique de votre activité.</p></div><Link href={route('dashboard')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#2563EB]"><ChevronLeft size={17} /> Retour à l’espace</Link></div>

        <section ref={formRef} className="mb-7 overflow-hidden rounded-[26px] border border-blue-100 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.35)]">
            <header className="flex items-center gap-3 border-b border-blue-100 bg-gradient-to-r from-blue-50 to-white px-5 py-5 sm:px-7"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm"><FileUp size={20} /></span><div><h2 className="text-base font-bold text-[#0C204D]">{editing ? 'Remplacer un rapport' : 'Déposer un rapport PDF'}</h2><p className="mt-1 text-xs text-slate-500">Compte collaborateur · {user.name}</p></div></header>
            <form onSubmit={submit} className="space-y-5 p-5 sm:p-7">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(180px,.7fr)]">
                    <Field label="Titre du rapport" error={errors.title}><input required maxLength="255" value={data.title} onChange={(event) => setData('title', event.target.value)} placeholder="Ex. Rapport journalier — suivi client" className="form-control !py-3" /></Field>
                    <Field label="Date du rapport" error={errors.report_date}><input required type="date" value={data.report_date} onChange={(event) => setData('report_date', event.target.value)} className="form-control !py-3" /></Field>
                </div>

                <div onDragEnter={(event) => { event.preventDefault(); setDragging(true); }} onDragOver={(event) => event.preventDefault()} onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); setSelectedFile(event.dataTransfer.files?.[0]); }} className={`rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${dragging ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-slate-50/60 hover:border-blue-200 hover:bg-blue-50/40'}`}>
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-sm"><UploadCloud size={22} /></span>
                    <p className="mt-3 text-sm font-semibold text-[#0C204D]">Glissez votre rapport PDF ici</p>
                    <p className="mt-1 text-xs text-slate-400">ou choisissez un fichier sur votre ordinateur · PDF uniquement · 20 Mo maximum</p>
                    <input ref={fileInput} type="file" accept=".pdf,application/pdf" onChange={(event) => setSelectedFile(event.target.files?.[0])} className="sr-only" aria-label="Sélectionner un rapport PDF" />
                    <button type="button" onClick={() => fileInput.current?.click()} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-white px-4 py-2.5 text-xs font-semibold text-[#2563EB] shadow-sm transition hover:bg-blue-50"><FileText size={15} /> Parcourir les fichiers</button>
                    {data.file && <p className="mt-3 break-all text-xs font-semibold text-slate-600">{data.file.name} <span className="font-normal text-slate-400">· {(data.file.size / 1024 / 1024).toFixed(1)} Mo</span></p>}
                    {!data.file && editing && <p className="mt-3 text-xs text-slate-500">Fichier actuel : <span className="font-semibold">{editing.original_name}</span>. Sélectionnez un nouveau fichier pour le remplacer, ou laissez vide pour conserver le PDF.</p>}
                    {errors.file && <p className="mt-2 text-xs font-semibold text-rose-600">{errors.file}</p>}
                </div>

                {progress && <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500 transition-[width]" style={{ width: `${progress.percentage}%` }} /></div>}
                <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={resetForm} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:bg-slate-100">{editing ? 'Annuler le remplacement' : 'Effacer'}</button><button type="submit" disabled={processing} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{processing ? <LoaderCircle size={16} className="animate-spin" /> : <UploadCloud size={16} />}{editing ? 'Enregistrer les modifications' : 'Déposer le rapport'}</button></div>
            </form>
        </section>

        <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-[#0C204D]">Historique des rapports</h2><p className="mt-1 text-xs text-slate-500">Tous vos rapports, du plus récent au plus ancien.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#2563EB]">{reports.length} rapport{reports.length === 1 ? '' : 's'}</span></div>
            {reports.length ? <div className="space-y-3">{reports.map((report) => <article key={report.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex min-w-0 items-start gap-3.5"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><FileText size={19} /></span><div className="min-w-0"><h3 className="truncate text-sm font-bold text-[#0C204D]">{report.title}</h3><p className="mt-1 truncate text-xs text-slate-500">{report.original_name}</p><p className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] text-slate-400"><CalendarDays size={12} />{dateLabel(report.report_date)}</p></div></div>
                <div className="flex flex-wrap items-center gap-2"><a href={route('reports.view', report.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-blue-100 px-3 py-2 text-xs font-semibold text-[#2563EB] transition hover:bg-blue-50"><FileText size={14} /> Consulter</a><a href={route('reports.download', report.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"><ArrowDownToLine size={14} /> Télécharger</a><button type="button" onClick={() => startReplacement(report)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"><Pencil size={14} /> Remplacer</button><button type="button" onClick={() => setDeleting(report)} title="Supprimer le rapport" className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50"><Trash2 size={15} /></button></div>
            </article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]"><FileText size={22} /></span><h3 className="mt-4 text-sm font-bold text-[#0C204D]">Aucun rapport déposé</h3><p className="mt-1 text-xs text-slate-400">Votre premier rapport PDF apparaîtra ici après son dépôt.</p></div>}
        </section>

        {deleting && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-report-title"><div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><Trash2 size={19} /></span><h2 id="delete-report-title" className="mt-4 text-lg font-bold text-[#0C204D]">Supprimer ce rapport ?</h2><p className="mt-2 text-sm text-slate-500">« {deleting.title} » sera retiré de votre historique.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setDeleting(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button type="button" onClick={deleteReport} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700">Supprimer</button></div></div></div>}
        <Toast message={toast} onClose={() => setToast('')} />
    </AuthenticatedLayout>;
}

function Field({ label, error, children }) {
    return <label className="block text-xs font-semibold text-slate-600">{label}{children}{error && <span className="mt-1 block text-[11px] font-medium text-rose-600">{error}</span>}</label>;
}
