import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage } from '@inertiajs/react';
import {
    AlertCircle, Check, ChevronRight, Clock3, Copy, FileText, FolderKanban, ListTodo,
    Loader2, MessageSquare, Plus, Send, ShieldCheck, Sparkles, Trash2, X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const suggestionIcons = {
    report: FileText,
    overdue: Clock3,
    priority: ListTodo,
    projects: FolderKanban,
};

const getXsrfToken = () => {
    const token = document.cookie.split('; ').find((cookie) => cookie.startsWith('XSRF-TOKEN='))?.split('=').slice(1).join('=');
    return token ? decodeURIComponent(token) : '';
};

const firstName = (name = '') => name.trim().split(/\s+/)[0] || name;

const formatTime = (iso) => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const sameDay = date.toDateString() === new Date().toDateString();
    return sameDay
        ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const formatConversationDate = (iso) => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const sameDay = date.toDateString() === new Date().toDateString();
    return sameDay
        ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

function Inline({ text }) {
    const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).filter(Boolean);

    return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index} className="font-semibold text-[#0C204D]">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('`') && part.endsWith('`')) {
            return <code key={index} className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] text-[#0C204D]">{part.slice(1, -1)}</code>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return <em key={index}>{part.slice(1, -1)}</em>;
        }
        return <span key={index}>{part}</span>;
    });
}

const isBlockStart = (line) => {
    const trimmed = line.trim();
    return trimmed === ''
        || /^```/.test(trimmed)
        || /^#{1,4}\s+/.test(trimmed)
        || /^[-*•]\s+/.test(trimmed)
        || /^\d+[.)]\s+/.test(trimmed)
        || /^\|.*\|$/.test(trimmed);
};

const parseTableRow = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());

function MarkdownContent({ content }) {
    const lines = String(content ?? '').replace(/\r\n/g, '\n').split('\n');
    const blocks = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];
        const trimmed = line.trim();

        if (trimmed === '') {
            index += 1;
            continue;
        }

        if (/^```/.test(trimmed)) {
            const code = [];
            index += 1;
            while (index < lines.length && !/^```/.test(lines[index].trim())) {
                code.push(lines[index]);
                index += 1;
            }
            index += 1;
            blocks.push(
                <pre key={`code-${index}`} className="soft-scrollbar overflow-x-auto rounded-xl bg-[#0C204D] p-3 text-[11px] leading-5 text-blue-50">
                    <code>{code.join('\n')}</code>
                </pre>,
            );
            continue;
        }

        const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
        if (heading) {
            const level = heading[1].length;
            const classes = level === 1
                ? 'text-base font-bold text-[#0C204D]'
                : level === 2
                    ? 'text-sm font-bold text-[#0C204D]'
                    : 'text-[13px] font-bold text-[#0C204D]';
            blocks.push(<p key={`h-${index}`} className={`${classes} pt-1`}><Inline text={heading[2]} /></p>);
            index += 1;
            continue;
        }

        if (/^[-*•]\s+/.test(trimmed)) {
            const items = [];
            while (index < lines.length && /^[-*•]\s+/.test(lines[index].trim())) {
                items.push(lines[index].trim().replace(/^[-*•]\s+/, ''));
                index += 1;
            }
            blocks.push(
                <ul key={`ul-${index}`} className="space-y-1.5 pl-1">
                    {items.map((item, itemIndex) => (
                        <li key={itemIndex} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                            <span className="min-w-0 flex-1"><Inline text={item} /></span>
                        </li>
                    ))}
                </ul>,
            );
            continue;
        }

        if (/^\d+[.)]\s+/.test(trimmed)) {
            const items = [];
            while (index < lines.length && /^\d+[.)]\s+/.test(lines[index].trim())) {
                items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ''));
                index += 1;
            }
            blocks.push(
                <ol key={`ol-${index}`} className="space-y-1.5 pl-1">
                    {items.map((item, itemIndex) => (
                        <li key={itemIndex} className="flex gap-2">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[9px] font-bold text-[#2563EB]">{itemIndex + 1}</span>
                            <span className="min-w-0 flex-1"><Inline text={item} /></span>
                        </li>
                    ))}
                </ol>,
            );
            continue;
        }

        if (/^\|.*\|$/.test(trimmed)) {
            const rows = [];
            while (index < lines.length && /^\|.*\|$/.test(lines[index].trim())) {
                rows.push(lines[index]);
                index += 1;
            }
            const parsedRows = rows
                .map(parseTableRow)
                .filter((cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell) || cell === '---'));
            if (parsedRows.length > 0) {
                const [header, ...body] = parsedRows;
                blocks.push(
                    <div key={`table-${index}`} className="soft-scrollbar overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full min-w-[420px] text-left text-[11px]">
                            <thead className="bg-slate-100/80 text-[10px] uppercase tracking-wide text-slate-500">
                                <tr>{header.map((cell, cellIndex) => <th key={cellIndex} className="px-3 py-2 font-semibold"><Inline text={cell} /></th>)}</tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {body.map((row, rowIndex) => (
                                    <tr key={rowIndex}>
                                        {row.map((cell, cellIndex) => <td key={cellIndex} className="px-3 py-2 align-top text-slate-600"><Inline text={cell} /></td>)}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>,
                );
            }
            continue;
        }

        const paragraph = [trimmed];
        index += 1;
        while (index < lines.length && !isBlockStart(lines[index])) {
            paragraph.push(lines[index].trim());
            index += 1;
        }
        blocks.push(<p key={`p-${index}`}><Inline text={paragraph.join(' ')} /></p>);
    }

    return <div className="space-y-3 text-[13px] leading-6">{blocks}</div>;
}

function ConversationHistory({
    conversations, activeId, loading, onNew, onSelect, onDelete, onClose, className = '',
}) {
    return (
        <div className={`flex flex-col ${className}`}>
            <div className="flex items-center justify-between gap-2 px-1 pb-3">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Historique</p>
                    <p className="mt-0.5 text-xs font-semibold text-[#0C204D]">Mes conversations</p>
                </div>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={onNew}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-2.5 py-2 text-[11px] font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700"
                    >
                        <Plus size={14} /> Nouvelle
                    </button>
                    {onClose && (
                        <button type="button" aria-label="Fermer l’historique" onClick={onClose} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>
            <div className="soft-scrollbar min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {loading && (
                    <div className="flex items-center justify-center gap-2 rounded-xl bg-slate-50 px-3 py-4 text-[11px] text-slate-400">
                        <Loader2 size={14} className="animate-spin" /> Chargement…
                    </div>
                )}
                {!loading && conversations.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
                        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm"><MessageSquare size={17} /></span>
                        <p className="mt-3 text-xs font-semibold text-slate-600">Aucune conversation</p>
                        <p className="mt-1 text-[11px] leading-5 text-slate-400">Vos échanges avec Carrez Copilot apparaîtront ici.</p>
                    </div>
                )}
                {conversations.map((conversation) => {
                    const active = conversation.id === activeId;
                    return (
                        <div
                            key={conversation.id}
                            className={`group flex items-center gap-1 rounded-xl border px-1.5 py-1.5 transition ${active ? 'border-blue-200 bg-blue-50' : 'border-transparent hover:bg-slate-50'}`}
                        >
                            <button
                                type="button"
                                onClick={() => onSelect(conversation.id)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left"
                            >
                                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-500'}`}>
                                    <MessageSquare size={14} />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className={`block truncate text-xs font-semibold ${active ? 'text-[#0C204D]' : 'text-slate-700'}`}>{conversation.title}</span>
                                    <span className="mt-0.5 block text-[10px] text-slate-400">{formatConversationDate(conversation.updated_at)}</span>
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={(event) => onDelete(conversation.id, event)}
                                aria-label={`Supprimer la conversation « ${conversation.title} »`}
                                title="Supprimer"
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                                <Trash2 size={14} />
                            </button>
                        </div>
                    );
                })}
            </div>
            <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[10px] leading-4 text-slate-400">
                <ShieldCheck size={12} className="shrink-0 text-[#2563EB]" /> Conversations privées et enregistrées dans votre espace.
            </p>
        </div>
    );
}

function Welcome({ user, suggestions, canUse, onSuggestion }) {
    const roleLabel = user.role === 'admin' ? 'Administrateur' : 'Collaborateur';

    return (
        <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center py-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0C204D] text-white shadow-lg shadow-blue-200">
                <Sparkles size={26} />
            </span>
            <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2563EB]">Votre assistant IA</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0C204D] sm:text-[28px]">Bonjour {firstName(user.name)},</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                Je suis <strong className="font-semibold text-slate-700">Carrez Copilot</strong>, connecté en temps réel à vos données.
                En tant que <span className="font-semibold text-slate-700">{roleLabel}</span>, je peux consulter vos tâches,
                analyser vos projets et générer vos rapports.
            </p>
            <div className="mt-7 grid w-full gap-3 sm:grid-cols-2">
                {suggestions.map((item) => {
                    const Icon = suggestionIcons[item.icon] ?? Sparkles;
                    return (
                        <button
                            key={item.label}
                            type="button"
                            disabled={!canUse}
                            onClick={() => onSuggestion(item.prompt)}
                            className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-blue-200 hover:bg-blue-50/40 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] transition group-hover:bg-[#2563EB] group-hover:text-white">
                                <Icon size={17} />
                            </span>
                            <span className="flex-1 text-xs font-semibold text-slate-700 group-hover:text-[#0C204D]">{item.label}</span>
                            <ChevronRight size={15} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#2563EB]" />
                        </button>
                    );
                })}
            </div>
            <p className="mt-5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck size={13} /> Les réponses respectent automatiquement vos rôles et permissions.
            </p>
        </div>
    );
}

function MessageBubble({ message, copied, onCopy }) {
    if (message.role === 'user') {
        return (
            <div className="flex justify-end">
                <div className="max-w-[85%]">
                    <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#2563EB] px-4 py-3 text-[13px] leading-6 text-white shadow-sm shadow-blue-100">
                        {message.content}
                    </div>
                    <p className="mt-1 pr-1 text-right text-[10px] text-slate-400">{formatTime(message.created_at)}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0C204D] text-white shadow-sm">
                <Sparkles size={15} />
            </span>
            <div className="min-w-0 flex-1">
                <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50/80 px-4 py-3 text-slate-700">
                    <MarkdownContent content={message.content} />
                </div>
                <div className="mt-1.5 flex items-center gap-2 pl-1 text-[10px] text-slate-400">
                    <span>{formatTime(message.created_at)}</span>
                    <button
                        type="button"
                        onClick={() => onCopy(message)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Copier la réponse"
                    >
                        {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                        {copied ? 'Copié' : 'Copier'}
                    </button>
                </div>
            </div>
        </div>
    );
}

function ThinkingBubble() {
    return (
        <div className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0C204D] text-white shadow-sm">
                <Sparkles size={15} />
            </span>
            <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                    {[0, 1, 2].map((dot) => (
                        <span
                            key={dot}
                            className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#2563EB]"
                            style={{ animationDelay: `${dot * 120}ms` }}
                        />
                    ))}
                </span>
                Carrez Copilot analyse vos données…
            </div>
        </div>
    );
}

export default function CopilotIndex({
    copilot = { enabled: true, configured: false },
    conversations: initialConversations = [],
    activeConversation: initialActiveConversation = null,
    suggestions = [],
}) {
    const { auth } = usePage().props;
    const user = auth.user;
    const [conversations, setConversations] = useState(initialConversations);
    const [activeId, setActiveId] = useState(initialActiveConversation?.id ?? null);
    const [messages, setMessages] = useState(initialActiveConversation?.messages ?? []);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [loadingConversation, setLoadingConversation] = useState(false);
    const [error, setError] = useState('');
    const [historyOpen, setHistoryOpen] = useState(false);
    const [copiedId, setCopiedId] = useState(null);
    const scrollRef = useRef(null);
    const textareaRef = useRef(null);

    const canUse = Boolean(copilot?.enabled && copilot?.configured);
    const isDisabled = !copilot?.enabled;
    const missingConfig = copilot?.enabled && !copilot?.configured;

    useEffect(() => {
        const element = scrollRef.current;
        if (element) {
            element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
        }
    }, [messages, sending]);

    useEffect(() => {
        const element = textareaRef.current;
        if (!element) return;
        element.style.height = 'auto';
        element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
    }, [input]);

    const updateConversationMeta = (conversation) => {
        setConversations((current) => {
            const previous = current.find((item) => item.id === conversation.id);
            const others = current.filter((item) => item.id !== conversation.id);
            return [{ ...previous, ...conversation }, ...others];
        });
    };

    const startNewConversation = () => {
        if (sending) return;
        setActiveId(null);
        setMessages([]);
        setError('');
        setInput('');
        setHistoryOpen(false);
        window.setTimeout(() => textareaRef.current?.focus(), 50);
    };

    const openConversation = async (id) => {
        if (sending) return;
        if (id === activeId) {
            setHistoryOpen(false);
            return;
        }
        setLoadingConversation(true);
        setError('');
        setHistoryOpen(false);
        try {
            const response = await fetch(route('copilot.conversations.show', id), {
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                credentials: 'same-origin',
            });
            let data = null;
            try {
                data = await response.json();
            } catch {
                data = null;
            }
            if (!response.ok) {
                throw new Error(data?.message || 'Impossible de charger cette conversation.');
            }
            setActiveId(data.conversation.id);
            setMessages(data.conversation.messages ?? []);
        } catch (requestError) {
            setError(requestError.message || 'Impossible de charger cette conversation.');
        } finally {
            setLoadingConversation(false);
        }
    };

    const deleteConversation = async (id, event) => {
        event?.stopPropagation();
        if (sending) return;
        if (!window.confirm('Supprimer cette conversation ?')) return;
        try {
            const response = await fetch(route('copilot.conversations.destroy', id), {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                credentials: 'same-origin',
            });
            if (!response.ok) {
                throw new Error('Impossible de supprimer cette conversation.');
            }
            setConversations((current) => current.filter((item) => item.id !== id));
            if (activeId === id) {
                setActiveId(null);
                setMessages([]);
                setError('');
            }
        } catch (requestError) {
            setError(requestError.message || 'Impossible de supprimer cette conversation.');
        }
    };

    const sendMessage = async (textOverride) => {
        const messageText = (textOverride ?? input).trim();
        if (!messageText || sending || !canUse) return;

        const optimisticUserMessage = {
            id: `temp-${Date.now()}`,
            role: 'user',
            content: messageText,
            created_at: new Date().toISOString(),
        };
        const targetConversationId = activeId;

        setMessages((current) => [...current, optimisticUserMessage]);
        setInput('');
        setError('');
        setSending(true);

        try {
            const response = await fetch(route('copilot.chat'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    message: messageText,
                    conversation_id: targetConversationId,
                }),
            });
            let data = null;
            try {
                data = await response.json();
            } catch {
                data = null;
            }

            if (!response.ok) {
                setError(data?.message || 'Une erreur est survenue. Veuillez réessayer.');
                if (data?.user_message) {
                    setMessages((current) => current.map((item) => (
                        item.id === optimisticUserMessage.id ? data.user_message : item
                    )));
                }
                if (data?.conversation) {
                    updateConversationMeta(data.conversation);
                    setActiveId(data.conversation.id);
                }
                return;
            }

            setMessages((current) => {
                const withoutOptimistic = current.filter((item) => item.id !== optimisticUserMessage.id);
                return [...withoutOptimistic, data.user_message, data.assistant_message];
            });
            setActiveId(data.conversation.id);
            updateConversationMeta(data.conversation);
        } catch {
            setError('Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.');
        } finally {
            setSending(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        sendMessage();
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            sendMessage();
        }
    };

    const copyMessage = async (message) => {
        try {
            await navigator.clipboard.writeText(message.content);
            setCopiedId(message.id);
            window.setTimeout(() => setCopiedId((current) => (current === message.id ? null : current)), 2000);
        } catch {
            // Clipboard access is optional.
        }
    };

    const historyProps = {
        conversations,
        activeId,
        loading: loadingConversation,
        onNew: startNewConversation,
        onSelect: openConversation,
        onDelete: deleteConversation,
    };

    return (
        <AuthenticatedLayout>
            <Head title="Carrez Copilot" />
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Assistant IA · Carrez Task Manager</p>
                    <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight text-[#0C204D]">
                        Carrez Copilot
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#2563EB]">
                            <Sparkles size={12} /> IA
                        </span>
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">Interrogez vos tâches, projets et statistiques en temps réel, ou générez vos rapports.</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-500 shadow-sm">
                        <ShieldCheck size={14} className="text-[#2563EB]" /> Lecture seule
                    </span>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
                <aside className="hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)] lg:flex lg:h-[calc(100vh-230px)] lg:min-h-[560px]">
                    <ConversationHistory {...historyProps} className="h-full w-full" />
                </aside>

                <section className="flex h-[calc(100vh-230px)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_3px_14px_-10px_rgba(15,23,42,.2)]">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => setHistoryOpen(true)}
                                aria-label="Ouvrir l’historique des conversations"
                                className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#2563EB] lg:hidden"
                            >
                                <MessageSquare size={17} />
                            </button>
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0C204D] text-white shadow-sm shadow-blue-200">
                                <Sparkles size={17} />
                            </span>
                            <div>
                                <p className="text-sm font-bold text-[#0C204D]">Carrez Copilot</p>
                                <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                                    <span className={`h-1.5 w-1.5 rounded-full ${canUse ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                    {isDisabled ? 'Assistant désactivé' : copilot?.configured ? 'Connecté aux données en temps réel' : 'Configuration à compléter'}
                                </p>
                            </div>
                        </div>
                        <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-500 sm:inline-flex">
                            <ShieldCheck size={12} /> Consultation & rapports
                        </div>
                    </div>

                    <div ref={scrollRef} className="soft-scrollbar flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                        {loadingConversation ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
                                <Loader2 size={22} className="animate-spin text-[#2563EB]" />
                                <p className="text-xs font-medium">Chargement de la conversation…</p>
                            </div>
                        ) : messages.length === 0 ? (
                            <Welcome user={user} suggestions={suggestions} canUse={canUse} onSuggestion={sendMessage} />
                        ) : (
                            <div className="mx-auto flex max-w-3xl flex-col gap-5">
                                {messages.map((message) => (
                                    <MessageBubble
                                        key={message.id}
                                        message={message}
                                        copied={copiedId === message.id}
                                        onCopy={copyMessage}
                                    />
                                ))}
                                {sending && <ThinkingBubble />}
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="mx-4 mb-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-5 text-rose-700 sm:mx-6">
                            <AlertCircle size={15} className="mt-0.5 shrink-0" />
                            <span className="flex-1">{error}</span>
                            <button type="button" aria-label="Masquer l’erreur" onClick={() => setError('')} className="rounded-md p-0.5 text-rose-400 transition hover:bg-rose-100 hover:text-rose-600">
                                <X size={14} />
                            </button>
                        </div>
                    )}

                    {isDisabled && (
                        <div className="mx-4 mb-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-800 sm:mx-6">
                            <AlertCircle size={15} className="mt-0.5 shrink-0" />
                            <span>Carrez Copilot est temporairement désactivé. Contactez un administrateur pour l’activer.</span>
                        </div>
                    )}

                    {missingConfig && (
                        <div className="mx-4 mb-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-800 sm:mx-6">
                            <AlertCircle size={15} className="mt-0.5 shrink-0" />
                            <span>Carrez Copilot n’est pas encore configuré : la variable OPENAI_API_KEY est absente de l’environnement.</span>
                        </div>
                    )}

                    <div className="border-t border-slate-100 bg-white px-4 pb-4 pt-3 sm:px-6">
                        <form
                            onSubmit={handleSubmit}
                            className={`mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border bg-white p-2 pl-4 shadow-sm transition ${canUse
                                ? 'border-slate-200 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-500/10'
                                : 'border-slate-200 bg-slate-50'}`}
                        >
                            <textarea
                                ref={textareaRef}
                                rows={1}
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                onKeyDown={handleKeyDown}
                                disabled={!canUse || sending}
                                placeholder={canUse ? 'Posez une question sur vos tâches, projets ou rapports…' : 'Carrez Copilot est indisponible'}
                                className="max-h-40 min-h-[44px] flex-1 resize-none border-0 bg-transparent py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:text-slate-400"
                            />
                            <button
                                type="submit"
                                disabled={!canUse || sending || input.trim() === ''}
                                aria-label="Envoyer le message"
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
                            >
                                {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={17} />}
                            </button>
                        </form>
                        <p className="mx-auto mt-2 max-w-3xl text-center text-[10px] text-slate-400">
                            Carrez Copilot peut analyser les données accessibles à votre compte. Entrée pour envoyer · Maj+Entrée pour une nouvelle ligne.
                        </p>
                    </div>
                </section>
            </div>

            {historyOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Fermer l’historique"
                        onClick={() => setHistoryOpen(false)}
                        className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px]"
                    />
                    <aside className="absolute inset-y-0 left-0 flex w-[310px] max-w-[86vw] flex-col bg-white p-4 shadow-2xl">
                        <ConversationHistory {...historyProps} onClose={() => setHistoryOpen(false)} className="h-full w-full" />
                    </aside>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
