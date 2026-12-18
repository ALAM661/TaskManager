import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowDownToLine, FileText, Image, MessageCircle, Paperclip, Plus, Search, Send,
    Check, LogOut, Pencil, Reply, ShieldCheck, Smile, Sticker, Trash2, UsersRound, X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import runnerSticker from './stickers/runner.svg';
import dancerSticker from './stickers/dancer.svg';
import laughingSticker from './stickers/laughing.svg';
import clappingSticker from './stickers/clapping.svg';
import sunshineSticker from './stickers/sunshine.svg';
import starSticker from './stickers/star.svg';
import heartSticker from './stickers/heart.svg';
import partySticker from './stickers/party.svg';

const roleLabel = (role) => role === 'admin' ? 'Administrateur' : 'Collaborateur';
const participantInitials = (name = '') => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const messageTime = (date) => date ? new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
const fileSize = (size = 0) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} Ko` : `${(size / (1024 * 1024)).toFixed(1)} Mo`;
const reactionEmojis = ['👍', '❤️', '😂', '😍', '🔥', '🏃‍♂️', '🏃‍♀️', '🚶‍♂️', '🚴‍♂️', '🤸‍♂️', '🕺', '💃', '🏋️‍♂️'];
const emojiGroups = {
    'Visages': [['😀', 'sourire heureux'], ['😃', 'grand sourire'], ['😄', 'rire'], ['😁', 'sourire dents'], ['😆', 'rire yeux fermés'], ['🥹', 'ému'], ['😂', 'rire larmes'], ['🤣', 'mort de rire'], ['😊', 'sourire doux'], ['😍', 'yeux cœur'], ['🥰', 'amoureux'], ['😘', 'bisou'], ['😎', 'cool lunettes'], ['🤔', 'réflexion'], ['🤗', 'câlin'], ['😴', 'dormir'], ['😮', 'surpris'], ['😭', 'pleurer'], ['😡', 'colère'], ['🤩', 'étoiles'], ['😅', 'sourire gêné'], ['🙃', 'tête à l’envers']],
    'Gestes': [['👍', 'pouce haut ok'], ['👎', 'pouce bas'], ['👏', 'applaudir bravo'], ['🙌', 'mains levées'], ['🙏', 'merci prière'], ['👋', 'salut'], ['✌️', 'victoire paix'], ['🤝', 'poignée main'], ['💪', 'force muscle'], ['🫶', 'cœur mains'], ['👌', 'parfait'], ['🤞', 'chance'], ['👀', 'yeux'], ['🫡', 'salut militaire']],
    'Activités': [['🏃‍♂️', 'homme court sport course'], ['🏃‍♀️', 'femme court sport course'], ['🚶‍♂️', 'homme marche'], ['🚴‍♂️', 'homme vélo cyclisme'], ['🤸‍♂️', 'homme gymnastique'], ['🕺', 'danse homme'], ['💃', 'danse femme'], ['🏋️‍♂️', 'homme musculation poids'], ['⚽', 'football'], ['🏀', 'basket'], ['🏆', 'trophée victoire'], ['🎉', 'fête confettis'], ['🎯', 'objectif'], ['🎨', 'créativité']],
    'Nature': [['🔥', 'feu chaud'], ['❤️', 'cœur rouge amour'], ['💚', 'cœur vert'], ['💙', 'cœur bleu'], ['🌟', 'étoile brillante'], ['☀️', 'soleil'], ['🌈', 'arc en ciel'], ['🌸', 'fleur'], ['🍀', 'trèfle chance'], ['🌻', 'tournesol']],
    'Objets': [['📎', 'trombone pièce jointe'], ['📌', 'épingle'], ['💡', 'idée'], ['🎁', 'cadeau'], ['📚', 'livres'], ['💻', 'ordinateur'], ['📅', 'calendrier'], ['✅', 'validé terminé'], ['🚀', 'fusée lancement'], ['⭐', 'étoile']]
};
const emojiItems = Object.entries(emojiGroups).flatMap(([category, items]) => items.map(([emoji, keywords]) => ({ emoji, category, keywords })));
const stickerAssets = import.meta.glob('./stickers/library/*.{png,webp,gif}', { eager: true, query: '?url', import: 'default' });
const stickerAnimals = [
    { key: 'cat', label: 'Chat', keywords: 'chat félin mignon' },
    { key: 'dog', label: 'Chien', keywords: 'chien chiot toutou' },
    { key: 'fox', label: 'Renard', keywords: 'renard rusé forêt' },
    { key: 'bear', label: 'Ours', keywords: 'ours ourson câlin' },
    { key: 'rabbit', label: 'Lapin', keywords: 'lapin oreilles carotte' },
    { key: 'panda', label: 'Panda', keywords: 'panda bambou' },
    { key: 'frog', label: 'Grenouille', keywords: 'grenouille mare saut' },
    { key: 'penguin', label: 'Pingouin', keywords: 'pingouin froid banquise' },
    { key: 'raccoon', label: 'Raton laveur', keywords: 'raton laveur masque' },
    { key: 'tiger', label: 'Tigre', keywords: 'tigre rayures jungle' },
];
const stickerActions = [
    { key: 'run', label: 'court', terms: 'course courir vite énergie' },
    { key: 'dance', label: 'danse', terms: 'danser musique fête' },
    { key: 'laugh', label: 'rit', terms: 'rire drôle amusant' },
    { key: 'cry', label: 'pleure', terms: 'pleurer tristesse larmes' },
    { key: 'clap', label: 'applaudit', terms: 'applaudir bravo félicitations' },
    { key: 'sleep', label: 'dort', terms: 'dormir sommeil fatigué' },
];
const originalStickers = [
    { key: 'runner', label: 'Course', category: 'Animés', src: runnerSticker, keywords: 'courir course sport' },
    { key: 'dancer', label: 'Danse', category: 'Animés', src: dancerSticker, keywords: 'danser danse fête' },
    { key: 'laughing', label: 'Rire', category: 'Animés', src: laughingSticker, keywords: 'rire amusant drôle' },
    { key: 'clapping', label: 'Applaudissements', category: 'Animés', src: clappingSticker, keywords: 'applaudir bravo félicitations' },
    { key: 'sunshine', label: 'Soleil', category: 'Statiques', src: sunshineSticker, keywords: 'soleil sourire' },
    { key: 'star', label: 'Étoile', category: 'Statiques', src: starSticker, keywords: 'étoile brillant réussite' },
    { key: 'heart', label: 'Cœur', category: 'Statiques', src: heartSticker, keywords: 'cœur amour' },
    { key: 'party', label: 'Fête', category: 'Statiques', src: partySticker, keywords: 'fête joie confettis' },
];
const illustratedStickers = stickerAnimals.flatMap((animal) => stickerActions.map((action) => ({
    key: `${animal.key}-${action.key}`,
    label: `${animal.label} ${action.label}`,
    category: 'Animaux',
    animated: false,
    src: stickerAssets[`./stickers/library/${animal.key}-${action.key}.png`],
    keywords: `${animal.keywords} ${action.terms}`,
})));
const animatedStickers = stickerActions.map((action) => ({
    key: `anim-${action.key}`,
    label: `${action.label[0].toLocaleUpperCase('fr')}${action.label.slice(1)} animé`,
    category: 'Animés',
    animated: true,
    src: stickerAssets[`./stickers/library/anim-${action.key}.webp`],
    keywords: `${action.terms} personnage animé webp`,
}));
const customStickers = [
        {
        key: 'kwin-01',
        label: 'Kwin',
        category: 'Animés',
        animated: true,
        src: stickerAssets['./stickers/library/kwin-01.gif'],
        keywords: 'kwin image sticker gif',
    },
    {
        key: 'fatigue-travail',
        label: 'Fatigue au travail',
        category: 'Animés',
        animated: true,
        src: stickerAssets['./stickers/library/fatigue-travail.gif'],
        keywords: 'fatigue travail bureau dormir sommeil',
    },
    {
        key: 'developpeur-deborde',
        label: 'Développeur débordé',
        category: 'Animés',
        animated: true,
        src: stickerAssets['./stickers/library/developpeur-deborde.gif'],
        keywords: 'developpeur stress travail ordinateur code',
    },
    {
        key: 'personnage-pleure',
        label: 'Personnage qui pleure',
        category: 'Animés',
        animated: true,
        src: stickerAssets['./stickers/library/personnage-pleure.gif'],
        keywords: 'pleurer tristesse larmes',
    },
];

const stickerLibrary = [
    ...originalStickers,
    ...illustratedStickers,
    ...animatedStickers,
    ...customStickers,
].filter(sticker => Boolean(sticker.src));
const stickerByKey = Object.fromEntries(stickerLibrary.map((sticker) => [sticker.key, sticker]));

export default function MessagesIndex({ conversations, users, groupCandidates = [], selectedConversationId, selectedParticipant, selectedParticipants = [], selectedGroup = null, selectedConversationView, view = 'mine', messages, hasOlderMessages, unreadCount, isAdmin }) {
    const currentUserId = usePage().props.auth.user.id;
    const [conversationItems, setConversationItems] = useState(conversations);
    const [activeView, setActiveView] = useState(view);
    const [chatMessages, setChatMessages] = useState(messages);
    const [currentUnreadCount, setCurrentUnreadCount] = useState(unreadCount);
    const [canLoadOlderMessages, setCanLoadOlderMessages] = useState(hasOlderMessages);
    const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
    const [search, setSearch] = useState('');
    const [newConversationOpen, setNewConversationOpen] = useState(false);
    const [groupFormOpen, setGroupFormOpen] = useState(false);
    const [editingGroup, setEditingGroup] = useState(null);
    const [groupDeleteCandidate, setGroupDeleteCandidate] = useState(null);
    const [leaveGroupCandidate, setLeaveGroupCandidate] = useState(null);
    const [deleteCandidate, setDeleteCandidate] = useState(null);
    const [replyTarget, setReplyTarget] = useState(null);
    const [picker, setPicker] = useState(null);
    const [notice, setNotice] = useState('');
    const messagesScrollerRef = useRef(null);
    const fileInputRef = useRef(null);
    const composerRef = useRef(null);
    const afterIdRef = useRef(messages[messages.length - 1]?.id ?? 0);
    const visibleMessageIdsRef = useRef(messages.slice(-500).map((message) => message.id));
    const previousUnreadRef = useRef(unreadCount);
    const loadingOlderRef = useRef(false);
    const olderRequestVersionRef = useRef(0);
    const pendingScrollRestoreRef = useRef(null);
    const shouldAutoScrollRef = useRef(true);
    const currentConversationIdRef = useRef(selectedConversationId);
    const { data: conversationData, setData: setConversationData, post: createConversation, processing: creatingConversation, errors: conversationErrors, reset: resetConversation } = useForm({ recipient_id: '' });
    const { data: groupData, setData: setGroupData, post: createGroup, patch: updateGroup, processing: savingGroup, errors: groupErrors, reset: resetGroup } = useForm({ name: '', member_ids: [], photo: null });
    const { data, setData, post, processing, errors, reset } = useForm({ type: 'text', body: '', attachment: null, reply_to_id: null });

    useEffect(() => {
        const switchedConversation = currentConversationIdRef.current !== selectedConversationId;
        if (switchedConversation) {
            currentConversationIdRef.current = selectedConversationId;
            setActiveView(selectedConversationView ?? view);
            olderRequestVersionRef.current += 1;
            loadingOlderRef.current = false;
            setLoadingOlderMessages(false);
            pendingScrollRestoreRef.current = null;
            shouldAutoScrollRef.current = true;
            setReplyTarget(null);
            setData('reply_to_id', null);
        } else if (activeView !== view) {
            setActiveView(view);
        }
        setConversationItems(conversations);
        if (switchedConversation) {
            setChatMessages(messages);
        } else {
            const incomingById = new Map(messages.map((message) => [message.id, message]));
            setChatMessages((current) => {
                const currentIds = new Set(current.map((message) => message.id));
                const merged = current.map((message) => incomingById.has(message.id)
                    ? { ...message, ...incomingById.get(message.id) }
                    : message);
                const incoming = messages.filter((message) => !currentIds.has(message.id));
                if (incoming.length) {
                    shouldAutoScrollRef.current = true;
                    afterIdRef.current = Math.max(afterIdRef.current, ...incoming.map((message) => message.id));
                }

                return [...merged, ...incoming].sort((left, right) => left.id - right.id);
            });
        }
        setCurrentUnreadCount(unreadCount);
        setCanLoadOlderMessages(hasOlderMessages);
        previousUnreadRef.current = unreadCount;
        afterIdRef.current = messages[messages.length - 1]?.id ?? 0;
    }, [selectedConversationId, selectedConversationView, view, conversations, messages, hasOlderMessages, unreadCount, activeView]);

    useEffect(() => {
        visibleMessageIdsRef.current = chatMessages.slice(-500).map((message) => message.id);
    }, [chatMessages]);

    useEffect(() => {
        let mounted = true;
        let polling = false;
        const poll = async () => {
            if (polling) return;
            polling = true;
            try {
                const params = new URLSearchParams({ after_id: String(afterIdRef.current) });
                if (isAdmin || activeView === 'groups') params.set('view', selectedConversationView ?? activeView);
                if (selectedConversationId) {
                    params.set('conversation', String(selectedConversationId));
                    if (visibleMessageIdsRef.current.length) params.set('message_ids', visibleMessageIdsRef.current.join(','));
                }
                const response = await fetch(`${route('messages.updates')}?${params.toString()}`, {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (!response.ok) {
                    if (response.status === 404 && selectedConversationId && selectedConversationView === 'groups') {
                        setChatMessages([]);
                        router.get(route('messages.index'), { view: 'groups' }, { preserveState: false, replace: true });
                    }
                    return;
                }

                const update = await response.json();
                if (!mounted) return;
                setConversationItems(update.conversations ?? []);
                setCurrentUnreadCount(update.unread_count ?? 0);

                if (selectedConversationId) {
                    const incoming = (update.messages ?? []).filter((message) => !message.is_mine);
                    if (update.messages?.length) {
                        const scroller = messagesScrollerRef.current;
                        shouldAutoScrollRef.current = !scroller
                            || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
                    }
                    setChatMessages((current) => {
                        const readIds = new Set(update.read_message_ids ?? []);
                        const deletedIds = new Set(update.deleted_message_ids ?? []);
                        const messageStates = new Map((update.reaction_states ?? []).map((state) => [state.id, state.message]));
                        const next = current.filter((message) => !deletedIds.has(message.id)).map((message) => ({
                            ...message,
                            ...(messageStates.get(message.id) ?? {}),
                            read_at: readIds.has(message.id) ? message.read_at ?? new Date().toISOString() : message.read_at,
                            reactions: messageStates.get(message.id)?.reactions ?? message.reactions,
                        }));
                        const knownIds = new Set(next.map((message) => message.id));
                        return [...next, ...(update.messages ?? []).filter((message) => !knownIds.has(message.id))];
                    });
                    if (incoming.length) setNotice(`Nouveau message de ${incoming[0].sender_name}`);
                } else if ((update.unread_count ?? 0) > previousUnreadRef.current) {
                    setNotice('Vous avez reçu un nouveau message.');
                }

                previousUnreadRef.current = update.unread_count ?? 0;
                afterIdRef.current = update.next_after ?? afterIdRef.current;
            } catch {
                // Polling is retried automatically on the next interval.
            } finally {
                polling = false;
            }
        };

        poll();
        const interval = window.setInterval(poll, 5000);
        return () => {
            mounted = false;
            window.clearInterval(interval);
        };
    }, [selectedConversationId, selectedConversationView, activeView, isAdmin]);

    const lastVisibleMessageId = chatMessages[chatMessages.length - 1]?.id;

    useEffect(() => {
        const scroller = messagesScrollerRef.current;
        if (!scroller) return;

        if (pendingScrollRestoreRef.current) {
            if (loadingOlderRef.current) return;
            const previous = pendingScrollRestoreRef.current;
            scroller.scrollTop = previous.scrollTop + (scroller.scrollHeight - previous.scrollHeight);
            pendingScrollRestoreRef.current = null;
            shouldAutoScrollRef.current = false;
        } else if (shouldAutoScrollRef.current) {
            scroller.scrollTop = scroller.scrollHeight;
            shouldAutoScrollRef.current = false;
        }
    }, [chatMessages.length, lastVisibleMessageId, selectedConversationId, loadingOlderMessages]);

    useEffect(() => {
        if (!notice) return undefined;
        const timeout = window.setTimeout(() => setNotice(''), 5000);
        return () => window.clearTimeout(timeout);
    }, [notice]);

    const unreadByView = {
        mine: conversationItems.filter((conversation) => conversation.view === 'mine')
            .reduce((total, conversation) => total + conversation.unread_count, 0),
        team: conversationItems.filter((conversation) => conversation.view === 'team')
            .reduce((total, conversation) => total + conversation.unread_count, 0),
        groups: conversationItems.filter((conversation) => conversation.view === 'groups')
            .reduce((total, conversation) => total + conversation.unread_count, 0),
    };
    const activeUnreadCount = unreadByView[activeView] ?? currentUnreadCount;
    const viewConversations = conversationItems.filter((conversation) => conversation.view === activeView);
    const visibleConversations = viewConversations.filter((conversation) => {
        const names = [conversation.name, conversation.participants?.map((participant) => participant?.name).join(' '), conversation.participant?.name]
            .filter(Boolean).join(' ');

        return names.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr'));
    });
    const isReadOnlyTeamConversation = isAdmin && selectedConversationView === 'team';
    const isGroupConversation = selectedConversationView === 'groups' && selectedGroup !== null;
    const activeGroup = isGroupConversation
        ? conversationItems.find((conversation) => conversation.type === 'group' && Number(conversation.id) === Number(selectedConversationId)) ?? selectedGroup
        : null;
    const activeGroupParticipants = activeGroup?.participants ?? selectedParticipants;

    const submitMessage = (event) => {
        event.preventDefault();
        if (!selectedConversationId || processing || (!data.body.trim() && !data.attachment)) return;
        shouldAutoScrollRef.current = true;
        post(route('messages.store', selectedConversationId), {
            preserveScroll: true,
            onSuccess: () => {
                reset('body', 'attachment', 'reply_to_id');
                setReplyTarget(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
            },
        });
    };

    const submitConversation = (event) => {
        event.preventDefault();
        createConversation(route('messages.conversations.store'), {
            onSuccess: () => {
                resetConversation();
                setNewConversationOpen(false);
            },
        });
    };

    const openGroupForm = (group = null) => {
        const groupMembers = group
            ? conversationItems.find((conversation) => conversation.type === 'group' && Number(conversation.id) === Number(group.id))?.participants ?? selectedParticipants
            : [];
        const currentUserIsCreator = group && Number(group.created_by) === Number(currentUserId);
        setEditingGroup(group);
        setGroupData({
            name: group?.name ?? '',
            member_ids: groupMembers.filter((participant) => !currentUserIsCreator || Number(participant.id) !== Number(currentUserId)).map((participant) => participant.id),
            photo: null,
        });
        setGroupFormOpen(true);
    };

    const submitGroup = (event) => {
        event.preventDefault();
        const options = { forceFormData: true, onSuccess: () => { setGroupFormOpen(false); setEditingGroup(null); resetGroup(); } };
        if (editingGroup) updateGroup(route('messages.groups.update', editingGroup.id), options);
        else createGroup(route('messages.groups.store'), options);
    };

    const replyToMessage = (message) => {
        const text = message.body || message.attachment_name || (message.sticker_key ? 'Autocollant' : 'Message');
        setReplyTarget({ id: message.id, sender_name: message.sender_name, body: text });
        setData('reply_to_id', message.id);
        composerRef.current?.focus();
    };

    const editMessage = (message, body, onComplete, onFailure) => {
        router.patch(route('messages.update', message.id), { body }, {
            preserveScroll: true,
            onSuccess: () => {
                setChatMessages((current) => current.map((item) => item.id === message.id
                    ? { ...item, body: body.trim(), edited_at: new Date().toISOString() }
                    : item));
                onComplete();
            },
            onError: onFailure,
        });
    };

    const switchView = (nextView) => {
        setActiveView(nextView);
        router.get(route('messages.index'), { view: nextView }, { preserveState: false, preserveScroll: true });
    };

    const deleteGroup = () => {
        if (!groupDeleteCandidate) return;
        router.delete(route('messages.groups.destroy', groupDeleteCandidate.id), {
            onSuccess: () => setGroupDeleteCandidate(null),
        });
    };

    const leaveGroup = () => {
        if (!leaveGroupCandidate) return;
        router.delete(route('messages.groups.leave', leaveGroupCandidate.id), {
            onSuccess: () => setLeaveGroupCandidate(null),
        });
    };

    const deleteMessage = (mode) => {
        if (!deleteCandidate) return;
        const routeName = mode === 'everyone' ? 'messages.delete-for-everyone' : 'messages.delete-for-me';
        router.post(route(routeName, deleteCandidate.id), {}, {
            preserveScroll: true,
            onSuccess: () => {
                setChatMessages((current) => current.filter((message) => message.id !== deleteCandidate.id));
                setDeleteCandidate(null);
            },
        });
    };

    const insertEmoji = (emoji) => {
        const textarea = composerRef.current;
        const start = textarea?.selectionStart ?? data.body.length;
        const end = textarea?.selectionEnd ?? data.body.length;
        const nextBody = `${data.body.slice(0, start)}${emoji}${data.body.slice(end)}`;
        setData('body', nextBody);
        setPicker(null);
        requestAnimationFrame(() => {
            textarea?.focus();
            textarea?.setSelectionRange(start + emoji.length, start + emoji.length);
        });
    };

    const sendSticker = (sticker) => {
        if (!selectedConversationId) return;
        shouldAutoScrollRef.current = true;
        router.post(route('messages.store', selectedConversationId), {
            type: 'sticker',
            sticker_key: sticker.key,
            reply_to_id: data.reply_to_id,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setPicker(null);
                setReplyTarget(null);
                setData('reply_to_id', null);
            },
        });
    };

    const reactToMessage = (message, emoji) => {
        router.post(route('messages.reactions.toggle', message.id), { emoji }, { preserveScroll: true });
    };

    const loadOlderMessages = async () => {
        if (!selectedConversationId || !canLoadOlderMessages || loadingOlderRef.current || !chatMessages.length) return;
        const scroller = messagesScrollerRef.current;
        if (!scroller) return;

        loadingOlderRef.current = true;
        setLoadingOlderMessages(true);
        const requestVersion = ++olderRequestVersionRef.current;
        const requestedConversationId = selectedConversationId;
        shouldAutoScrollRef.current = false;
        pendingScrollRestoreRef.current = { scrollTop: scroller.scrollTop, scrollHeight: scroller.scrollHeight };

        try {
            const beforeId = chatMessages[0].id;
            const params = new URLSearchParams({ before_id: String(beforeId) });
            if (isAdmin || selectedConversationView === 'groups') params.set('view', selectedConversationView ?? activeView);
            const response = await fetch(`${route('messages.older', requestedConversationId)}?${params.toString()}`, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });
            if (!response.ok) throw new Error('Impossible de charger les messages précédents.');

            const older = await response.json();
            if (requestVersion !== olderRequestVersionRef.current) return;
            setCanLoadOlderMessages(older.has_more);
            if (older.messages.length) {
                setChatMessages((current) => {
                    const currentIds = new Set(current.map((message) => message.id));
                    return [...older.messages.filter((message) => !currentIds.has(message.id)), ...current];
                });
            } else {
                pendingScrollRestoreRef.current = null;
            }
        } catch {
            if (requestVersion !== olderRequestVersionRef.current) return;
            pendingScrollRestoreRef.current = null;
            setNotice('Impossible de charger les anciens messages.');
        } finally {
            if (requestVersion === olderRequestVersionRef.current) {
                loadingOlderRef.current = false;
                setLoadingOlderMessages(false);
            }
        }
    };

    const handleMessagesScroll = (event) => {
        if (event.currentTarget.scrollTop <= 48) loadOlderMessages();
    };

    return <AuthenticatedLayout>
        <Head title="Messages" />
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2563EB]">Espace privé</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#0C204D]">Messages</h1><p className="mt-2 text-sm text-slate-500">Conversations privées et échanges de groupe de l’équipe.</p></div>
            <div className="flex gap-2">
                {activeView === 'groups' && <button type="button" onClick={() => openGroupForm()} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"><UsersRound size={17} /> Nouveau groupe</button>}
                <button type="button" onClick={() => setNewConversationOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-[#2563EB]"><Plus size={17} /> Nouveau message</button>
            </div>
        </div>

        <div role="tablist" aria-label="Choisir les conversations" className="mb-4 flex flex-wrap gap-2 border-b border-slate-200">
            {(isAdmin
                ? [{ view: 'mine', label: 'Mes conversations' }, { view: 'team', label: 'Conversations de l’équipe' }, { view: 'groups', label: 'Groupes' }]
                : [{ view: 'mine', label: 'Conversations' }, { view: 'groups', label: 'Groupes' }]).map((tab) => {
                const active = activeView === tab.view;
                const unread = unreadByView[tab.view];

                return <button key={tab.view} type="button" role="tab" aria-selected={active} onClick={() => switchView(tab.view)} className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${active ? 'border-[#2563EB] text-[#2563EB]' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'}`}>
                    {tab.label}
                    <span className={`min-w-6 rounded-full px-2 py-0.5 text-center text-[10px] font-bold ${unread > 0 ? (active ? 'bg-[#2563EB] text-white' : 'bg-blue-50 text-[#2563EB]') : 'bg-slate-100 text-slate-500'}`}>{unread > 99 ? '99+' : unread}</span>
                </button>;
            })}
        </div>

        <section className="grid h-[calc(100dvh-260px)] min-h-[320px] grid-rows-1 overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_8px_35px_-24px_rgba(15,23,42,.35)] lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className={`${selectedConversationId ? 'hidden lg:flex' : 'flex'} min-h-0 flex-col overflow-hidden border-r border-slate-100`}>
                <div className="border-b border-slate-100 p-5">
                    <div className="flex items-center justify-between"><div><h2 className="text-sm font-bold text-[#0C204D]">{activeView === 'groups' ? 'Groupes' : 'Conversations'}</h2><p className="mt-1 text-[11px] text-slate-400">{activeUnreadCount} message{activeUnreadCount === 1 ? '' : 's'} non lu{activeUnreadCount === 1 ? '' : 's'}</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">{activeView === 'groups' ? <UsersRound size={17} /> : <MessageCircle size={17} />}</span></div>
                    <label className="relative mt-4 block"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={activeView === 'groups' ? 'Rechercher un groupe' : 'Rechercher une personne'} className="form-control !py-2 !pl-9 text-xs" /></label>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-2">
                    {visibleConversations.length ? visibleConversations.map((conversation) => {
                        const active = Number(selectedConversationId) === Number(conversation.id);
                        const teamConversation = isAdmin && conversation.view === 'team';
                        const groupConversation = conversation.type === 'group';
                        const participants = teamConversation || groupConversation ? conversation.participants ?? [] : [conversation.participant].filter(Boolean);
                        const conversationName = groupConversation
                            ? conversation.name
                            : teamConversation
                            ? participants.map((participant) => participant.name).join(' · ')
                            : conversation.participant?.name;
                        const latestMessage = conversation.latest_message;
                        const messagePreview = latestMessage?.body || latestMessage?.attachment_name || 'Démarrer la conversation';
                        const preview = groupConversation && latestMessage?.sender_name ? `${latestMessage.sender_name} : ${messagePreview}` : messagePreview;
                        const conversationHref = groupConversation || isAdmin
                            ? route('messages.index', { conversation: conversation.id, view: conversation.view })
                            : route('messages.index', { conversation: conversation.id });

                        return <Link key={conversation.id} href={conversationHref} className={`mb-1 flex items-start gap-3 rounded-2xl p-3.5 transition ${active ? 'bg-blue-50 ring-1 ring-blue-100' : 'hover:bg-slate-50'}`}>
                            <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-sm font-bold ${active ? 'bg-[#2563EB] text-white' : 'bg-[#0C204D] text-blue-100'}`}>{groupConversation && conversation.photo_url ? <img src={conversation.photo_url} alt="" className="h-full w-full object-cover" /> : groupConversation ? <UsersRound size={19} /> : teamConversation ? <span className="flex -space-x-2">{participants.slice(0, 2).map((participant) => <span key={participant.id} className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-[9px] font-bold text-white">{participantInitials(participant.name)}</span>)}</span> : participantInitials(conversation.participant?.name)}{!isAdmin && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />}</span>
                            <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-xs font-bold text-[#0C204D]">{conversationName}</span>{!isAdmin && latestMessage?.created_at && <span className="shrink-0 text-[9px] text-slate-400">{messageTime(latestMessage.created_at)}</span>}</span><span className="mt-1 block text-[10px] text-slate-400">{groupConversation ? `${participants.length} membres` : teamConversation ? 'Échanges entre collaborateurs' : roleLabel(conversation.participant?.role)}</span>{!isAdmin && <span className="mt-1.5 block truncate text-[11px] text-slate-500">{preview}</span>}</span>
                            {conversation.unread_count > 0 && <span className="mt-1 min-w-5 rounded-full bg-[#2563EB] px-1.5 py-0.5 text-center text-[10px] font-bold text-white">{conversation.unread_count > 99 ? '99+' : conversation.unread_count}</span>}
                        </Link>;
                    }) : <div className="px-5 py-12 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-300">{activeView === 'groups' ? <UsersRound size={21} /> : <MessageCircle size={21} />}</span><p className="mt-3 text-xs font-semibold text-slate-600">{activeView === 'groups' ? 'Aucun groupe' : `Aucune conversation${isAdmin ? ` dans « ${activeView === 'mine' ? 'Mes conversations' : 'Conversations de l’équipe'} »` : ''}`}</p><p className="mt-1 text-[10px] leading-5 text-slate-400">{activeView === 'groups' ? 'Créez un groupe et invitez des membres de l’équipe.' : 'Commencez un échange privé avec un membre de l’équipe.'}</p>{activeView === 'groups' ? <button type="button" onClick={() => openGroupForm()} className="mt-4 text-xs font-semibold text-[#2563EB] hover:text-blue-800">Nouveau groupe</button> : <button type="button" onClick={() => setNewConversationOpen(true)} className="mt-4 text-xs font-semibold text-[#2563EB] hover:text-blue-800">Nouveau message</button>}</div>}
                </div>
                <div className="border-t border-slate-100 p-4"><div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[10px] leading-4 text-slate-500"><ShieldCheck size={15} className="shrink-0 text-emerald-600" />{activeView === 'groups' ? 'Les groupes sont visibles uniquement par leurs membres.' : 'Les conversations sont visibles uniquement par leurs deux participants.'}</div></div>
            </aside>

            <div className={`${selectedConversationId ? 'flex' : 'hidden lg:flex'} min-h-0 min-w-0 flex-col overflow-hidden`}>
                {selectedConversationId && (selectedParticipant || selectedParticipants.length > 0) ? <>
                    <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
                        <Link href={route('messages.index')} aria-label="Retour aux conversations" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 lg:hidden"><X size={17} /></Link>
                        {isReadOnlyTeamConversation ? <>
                            <span className="flex -space-x-2">{selectedParticipants.map((participant) => <span key={participant.id} className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white bg-[#0C204D] text-[10px] font-bold text-white">{participantInitials(participant.name)}</span>)}</span>
                            <div className="min-w-0"><h2 className="truncate text-sm font-bold text-[#0C204D]">Conversation de l’équipe</h2><p className="mt-0.5 truncate text-[10px] text-slate-400">{selectedParticipants.map((participant) => participant.name).join(' · ')}</p></div>
                            <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-500">Lecture seule</span>
                        </> : isGroupConversation ? <>
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0C204D] text-white">{activeGroup.photo_url ? <img src={activeGroup.photo_url} alt="" className="h-full w-full object-cover" /> : <UsersRound size={19} />}</span>
                            <div className="min-w-0"><h2 className="truncate text-sm font-bold text-[#0C204D]">{activeGroup.name}</h2><p className="mt-0.5 truncate text-[10px] text-slate-400">{activeGroup.member_count ?? activeGroupParticipants.length} membres · {activeGroupParticipants.map((participant) => participant.name).join(' · ')}</p></div>
                            {(activeGroup.can_manage || isAdmin || activeGroup.is_member) && <div className="ml-auto flex shrink-0 gap-1">{activeGroup.can_manage && <button type="button" title="Modifier le groupe" aria-label="Modifier le groupe" onClick={() => openGroupForm(activeGroup)} className="rounded-lg p-2 text-slate-400 transition hover:bg-blue-50 hover:text-[#2563EB]"><Pencil size={15} /></button>}{isAdmin && <button type="button" title="Supprimer le groupe" aria-label="Supprimer le groupe" onClick={() => setGroupDeleteCandidate(activeGroup)} className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button>}{activeGroup.is_member && <button type="button" title="Quitter le groupe" aria-label="Quitter le groupe" onClick={() => setLeaveGroupCandidate(activeGroup)} className="rounded-lg p-2 text-slate-400 transition hover:bg-amber-50 hover:text-amber-700"><LogOut size={15} /></button>}</div>}
                        </> : <>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0C204D] text-sm font-bold text-white">{participantInitials(selectedParticipant.name)}</span>
                            <div className="min-w-0"><h2 className="truncate text-sm font-bold text-[#0C204D]">{selectedParticipant.name}</h2><p className="mt-0.5 text-[10px] text-slate-400">{roleLabel(selectedParticipant.role)} · Conversation privée</p></div>
                        </>}
                    </header>

                    <div ref={messagesScrollerRef} onScroll={handleMessagesScroll} className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-[#F8FAFD] px-4 py-4 sm:px-7 sm:py-5">
                        {loadingOlderMessages && <div className="py-2 text-center text-[10px] font-medium text-slate-400">Chargement des anciens messages…</div>}
                        {chatMessages.length ? chatMessages.map((message, index) => {
                            const previous = chatMessages[index - 1];
                            const sameAuthor = previous && Number(previous.sender_id) === Number(message.sender_id);
                            const closeInTime = sameAuthor && Math.abs(new Date(message.created_at) - new Date(previous.created_at)) < 5 * 60 * 1000;

                            return <MessageBubble key={message.id} message={message} grouped={Boolean(closeInTime)} showSender={!message.is_mine && (!closeInTime || isGroupConversation)} readOnly={isReadOnlyTeamConversation} onDelete={() => setDeleteCandidate(message)} onReact={(emoji) => reactToMessage(message, emoji)} onReply={() => replyToMessage(message)} onEdit={(body, done, failed) => editMessage(message, body, done, failed)} />;
                        }) : <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-sm"><MessageCircle size={24} /></span><p className="mt-4 text-sm font-bold text-[#0C204D]">{isReadOnlyTeamConversation ? 'Aucun message dans cette conversation' : 'Votre conversation commence ici'}</p><p className="mt-1 text-xs text-slate-400">{isReadOnlyTeamConversation ? 'Aucun échange n’a encore été envoyé.' : 'Envoyez un message, un fichier ou un lien en toute confidentialité.'}</p></div>}
                    </div>

                    {isReadOnlyTeamConversation ? <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 text-xs text-slate-500 sm:px-7"><ShieldCheck size={15} className="text-[#2563EB]" />Consultation administrative en lecture seule</div> : <form onSubmit={submitMessage} className="shrink-0 border-t border-slate-100 bg-white p-4 sm:px-6 sm:py-5">
                        {replyTarget && <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border-l-2 border-[#2563EB] bg-blue-50/70 px-3 py-2"><div className="min-w-0"><p className="text-[10px] font-bold text-[#2563EB]">Réponse à {replyTarget.sender_name}</p><p className="truncate text-xs text-slate-600">{replyTarget.body}</p></div><button type="button" aria-label="Annuler la réponse" onClick={() => { setReplyTarget(null); setData('reply_to_id', null); }} className="rounded p-1 text-slate-400 hover:bg-white"><X size={14} /></button></div>}
                        {data.attachment && <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800"><Paperclip size={14} /><span className="max-w-[260px] truncate">{data.attachment.name}</span><button type="button" aria-label="Retirer la pièce jointe" onClick={() => { setData('attachment', null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="rounded p-0.5 hover:bg-blue-100"><X size={13} /></button></div>}
                        <textarea ref={composerRef} value={data.body} onChange={(event) => setData('body', event.target.value)} rows="2" maxLength="10000" placeholder={isGroupConversation ? 'Écrire au groupe…' : 'Écrire un message… (les liens https:// sont cliquables)'} className="form-control resize-none !rounded-2xl !border-slate-200 !py-3 text-sm" />
                        {(errors.body || errors.attachment) && <p className="mt-2 text-xs font-medium text-rose-600">{errors.body || errors.attachment}</p>}
                        <div className="mt-3 flex items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-1">
                                <input ref={fileInputRef} type="file" className="hidden" onChange={(event) => setData('attachment', event.target.files?.[0] ?? null)} />
                                <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#2563EB]"><Paperclip size={15} /> Joindre un fichier</button>
                                <div className="relative"><button type="button" aria-label="Insérer un emoji" aria-expanded={picker === 'emoji'} onClick={() => setPicker(picker === 'emoji' ? null : 'emoji')} className={`rounded-xl p-2 transition ${picker === 'emoji' ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-500 hover:bg-slate-100 hover:text-[#2563EB]'}`}><Smile size={17} /></button>{picker === 'emoji' && <EmojiPicker onSelect={insertEmoji} />}</div>
                                <div className="relative"><button type="button" aria-label="Ouvrir les stickers" aria-expanded={picker === 'sticker'} onClick={() => setPicker(picker === 'sticker' ? null : 'sticker')} className={`rounded-xl p-2 transition ${picker === 'sticker' ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-500 hover:bg-slate-100 hover:text-[#2563EB]'}`}><Sticker size={17} /></button>{picker === 'sticker' && <StickerPicker onSelect={sendSticker} />}</div>
                                <span className="ml-2 hidden text-[10px] text-slate-400 sm:inline">Tous fichiers · 20 Mo max.</span>
                            </div>
                            <button type="submit" disabled={processing || (!data.body.trim() && !data.attachment)} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Send size={14} /> Envoyer</button>
                        </div>
                    </form>}
                </> : <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center"><span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-blue-50 text-[#2563EB]">{activeView === 'groups' ? <UsersRound size={28} /> : <MessageCircle size={28} />}</span><h2 className="mt-5 text-lg font-bold text-[#0C204D]">{activeView === 'groups' ? 'Vos conversations de groupe' : 'Vos messages privés'}</h2><p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">{activeView === 'groups' ? 'Sélectionnez un groupe ou créez une nouvelle conversation de groupe.' : 'Sélectionnez une conversation ou démarrez un échange privé avec un membre de l’équipe.'}</p><button type="button" onClick={() => activeView === 'groups' ? openGroupForm() : setNewConversationOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white"><Plus size={15} />{activeView === 'groups' ? 'Nouveau groupe' : 'Nouveau message'}</button></div>}
            </div>
        </section>

        {notice && <div role="status" className="fixed bottom-5 right-5 z-40 flex max-w-sm items-center gap-2 rounded-xl bg-[#0C204D] px-4 py-3 text-xs font-medium text-white shadow-xl"><MessageCircle size={15} className="shrink-0 text-blue-200" />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Fermer la notification" className="ml-2 rounded p-1 text-blue-100 hover:bg-white/10"><X size={13} /></button></div>}

        {newConversationOpen && <div role="dialog" aria-modal="true" aria-labelledby="new-conversation-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setNewConversationOpen(false); }} className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C204D]/50 p-4 backdrop-blur-sm">
            <form onSubmit={submitConversation} className="w-full max-w-md rounded-[24px] border border-white/70 bg-white p-6 shadow-2xl sm:p-7">
                <div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><Plus size={19} /></span><h2 id="new-conversation-title" className="text-xl font-bold text-[#0C204D]">Nouveau message</h2><p className="mt-1 text-xs text-slate-400">Choisissez un membre pour créer une conversation privée.</p></div><button type="button" onClick={() => setNewConversationOpen(false)} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
                <label className="block text-xs font-semibold text-slate-600">Destinataire<select required value={conversationData.recipient_id} onChange={(event) => setConversationData('recipient_id', event.target.value)} className="form-control mt-1.5"><option value="">Sélectionner un membre</option>{users.map((member) => <option key={member.id} value={member.id}>{member.name} · {roleLabel(member.role)}</option>)}</select>{conversationErrors.recipient_id && <span className="mt-1 block text-[11px] text-rose-600">{conversationErrors.recipient_id}</span>}</label>
                <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={() => setNewConversationOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button type="submit" disabled={creatingConversation || !conversationData.recipient_id} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><MessageCircle size={14} /> Ouvrir la conversation</button></div>
            </form>
        </div>}

        {groupFormOpen && <div role="dialog" aria-modal="true" aria-labelledby="group-form-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setGroupFormOpen(false); }} className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C204D]/50 p-4 backdrop-blur-sm">
            <form onSubmit={submitGroup} className="my-6 w-full max-w-xl rounded-[24px] border border-white/70 bg-white p-6 shadow-2xl sm:p-8">
                <div className="mb-6 flex items-start justify-between"><div><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]"><UsersRound size={19} /></span><h2 id="group-form-title" className="text-xl font-bold text-[#0C204D]">{editingGroup ? 'Modifier le groupe' : 'Créer un groupe'}</h2><p className="mt-1 text-xs text-slate-400">Choisissez un nom, une photo et les membres du groupe.</p></div><button type="button" onClick={() => setGroupFormOpen(false)} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
                <div className="space-y-4">
                    <label className="block text-xs font-semibold text-slate-600">Nom du groupe<input required maxLength="120" value={groupData.name} onChange={(event) => setGroupData('name', event.target.value)} placeholder="Ex. Équipe projet" className="form-control mt-1.5" />{groupErrors.name && <span className="mt-1 block text-[11px] text-rose-600">{groupErrors.name}</span>}</label>
                    <label className="block text-xs font-semibold text-slate-600">Photo du groupe<input type="file" accept="image/*" onChange={(event) => setGroupData('photo', event.target.files?.[0] ?? null)} className="form-control mt-1.5 !py-2 text-xs" />{groupData.photo && <span className="mt-1 block truncate text-[10px] text-slate-400">{groupData.photo.name}</span>}{groupErrors.photo && <span className="mt-1 block text-[11px] text-rose-600">{groupErrors.photo}</span>}</label>
                    <fieldset><legend className="text-xs font-semibold text-slate-600">Participants <span className="font-normal text-slate-400">{editingGroup ? '(sélection des membres actifs)' : '(au moins 1 autre membre)'}</span></legend><div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">{groupCandidates.map((member) => {
                        const selected = groupData.member_ids.some((id) => Number(id) === Number(member.id));
                        return <label key={member.id} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs text-slate-600 transition ${member.is_active ? 'cursor-pointer hover:bg-slate-50' : selected ? 'cursor-pointer bg-amber-50/50' : 'cursor-not-allowed opacity-50'}`}><input type="checkbox" checked={selected} disabled={!member.is_active && !selected} onChange={() => setGroupData('member_ids', selected ? groupData.member_ids.filter((id) => Number(id) !== Number(member.id)) : [...groupData.member_ids, member.id])} className="rounded border-slate-300 text-[#2563EB] focus:ring-blue-500" /><span className="min-w-0 flex-1 truncate">{member.name}</span><span className="text-[10px] text-slate-400">{member.is_active ? roleLabel(member.role) : 'Inactif'}</span></label>;
                    })}{groupCandidates.length === 0 && <p className="px-3 py-5 text-center text-xs text-slate-400">Aucun autre membre actif.</p>}</div>{(groupErrors.member_ids || groupErrors['member_ids.0']) && <span className="mt-1 block text-[11px] text-rose-600">{groupErrors.member_ids || groupErrors['member_ids.0'] || 'Sélectionnez au moins deux participants.'}</span>}</fieldset>
                    {editingGroup && groupData.member_ids.length === 0 && Number(editingGroup.created_by) !== Number(currentUserId) && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">Aucun membre sélectionné : le groupe sera archivé et son historique conservé.</p>}
                    {editingGroup?.photo_url && !groupData.photo && <div className="flex items-center gap-3 text-[10px] text-slate-400"><img src={editingGroup.photo_url} alt="Photo actuelle du groupe" className="h-10 w-10 rounded-xl object-cover" />Photo actuelle du groupe</div>}
                </div>
                <div className="mt-7 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={() => setGroupFormOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Annuler</button><button type="submit" disabled={savingGroup || (!editingGroup && groupData.member_ids.length < 1)} className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Check size={14} />{editingGroup ? 'Enregistrer' : 'Créer le groupe'}</button></div>
            </form>
        </div>}

        {groupDeleteCandidate && isAdmin && <div role="alertdialog" aria-modal="true" aria-labelledby="delete-group-title" className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"><section className="w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl sm:p-7"><div className="mb-5 flex items-start justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 size={20} /></span><button type="button" onClick={() => setGroupDeleteCandidate(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div><h2 id="delete-group-title" className="text-lg font-bold text-[#0C204D]">Supprimer ce groupe ?</h2><p className="mt-2 text-sm leading-6 text-slate-500">Le groupe « {groupDeleteCandidate.name} » sera retiré des listes des membres. Ses messages existants sont conservés avec le groupe supprimé.</p><div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={() => setGroupDeleteCandidate(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Annuler</button><button type="button" onClick={deleteGroup} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700">Supprimer le groupe</button></div></section></div>}

        {leaveGroupCandidate && <div role="alertdialog" aria-modal="true" aria-labelledby="leave-group-title" className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"><section className="w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl sm:p-7"><div className="mb-5 flex items-start justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><LogOut size={20} /></span><button type="button" onClick={() => setLeaveGroupCandidate(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div><h2 id="leave-group-title" className="text-lg font-bold text-[#0C204D]">Quitter ce groupe ?</h2><p className="mt-2 text-sm leading-6 text-slate-500">{Number(leaveGroupCandidate.created_by) === Number(currentUserId) ? 'La responsabilité sera transférée à un membre actif restant, en privilégiant un administrateur. Sans membre actif, le groupe sera archivé et son historique conservé.' : 'Vous ne recevrez plus les nouveaux messages de ce groupe.'}</p><div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={() => setLeaveGroupCandidate(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Annuler</button><button type="button" onClick={leaveGroup} className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"><LogOut size={14} /> Quitter le groupe</button></div></section></div>}

        {deleteCandidate && <div role="dialog" aria-modal="true" aria-labelledby="delete-message-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteCandidate(null); }} className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
            <section className="w-full max-w-md rounded-3xl border border-white/70 bg-white p-6 shadow-2xl sm:p-7">
                <div className="mb-5 flex items-start justify-between"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 size={20} /></span><button type="button" onClick={() => setDeleteCandidate(null)} aria-label="Fermer" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
                <h2 id="delete-message-title" className="text-lg font-bold text-[#0C204D]">Supprimer ce message ?</h2><p className="mt-2 text-sm leading-6 text-slate-500">Choisissez si le message doit disparaître uniquement de votre conversation ou pour {isGroupConversation ? 'tous les membres du groupe' : 'les deux participants'}.</p>
                <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><button type="button" onClick={() => setDeleteCandidate(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Annuler</button><button type="button" onClick={() => deleteMessage('me')} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">Supprimer pour moi</button>{deleteCandidate.is_mine && !deleteCandidate.deleted_for_everyone && <button type="button" onClick={() => deleteMessage('everyone')} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-700">Supprimer pour tout le monde</button>}</div>
            </section>
        </div>}
    </AuthenticatedLayout>;
}

function MessageBubble({ message, grouped, showSender, readOnly = false, onDelete, onReact, onReply, onEdit }) {
    const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editedBody, setEditedBody] = useState(message.body ?? '');
    const [savingEdit, setSavingEdit] = useState(false);
    useEffect(() => {
        if (!editing) setEditedBody(message.body ?? '');
    }, [message.body, editing]);
    if (message.deleted_for_everyone) return null;
    if (message.type === 'system') return <div role="status" className="mx-auto my-3 max-w-[90%] rounded-full border border-blue-100 bg-white/80 px-4 py-2 text-center text-[10px] leading-5 text-slate-500 shadow-sm"><span>{message.body}</span><span className="ml-2 text-slate-400">{messageTime(message.created_at)}</span></div>;

    const isImage = message.attachment_mime?.startsWith('image/');
    const isPdf = message.attachment_mime === 'application/pdf';
    const sticker = stickerByKey[message.sticker_key];
    const bodyParts = message.body?.split(/(https?:\/\/[^\s]+)/g) ?? [];
    const saveEdit = (event) => {
        event.preventDefault();
        if (!editedBody.trim() || savingEdit) return;
        setSavingEdit(true);
        onEdit(editedBody, () => { setEditing(false); setSavingEdit(false); }, () => setSavingEdit(false));
    };

    return <div className={`group flex flex-col ${grouped ? '-mt-1' : ''} ${message.is_mine ? 'items-end' : 'items-start'}`}>
        <article className={`relative max-w-[88%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[75%] sm:px-4 ${message.is_mine ? `rounded-br-md bg-[#0C204D] text-white ${grouped ? 'rounded-tr-md' : ''}` : `rounded-bl-md border border-slate-100 bg-white text-slate-700 ${grouped ? 'rounded-tl-md' : ''}`}`}>
            {showSender && <p className="mb-1 text-[10px] font-bold text-[#2563EB]">{message.sender_name}</p>}
            {message.reply_to && <div className={`mb-2 rounded-lg border-l-2 px-2.5 py-1.5 ${message.is_mine ? 'border-blue-200 bg-white/10' : 'border-[#2563EB] bg-blue-50'}`}><p className={`text-[9px] font-bold ${message.is_mine ? 'text-blue-100' : 'text-[#2563EB]'}`}>{message.reply_to.sender_name}</p><p className={`truncate text-[10px] ${message.is_mine ? 'text-blue-100/80' : 'text-slate-500'}`}>{message.reply_to.body}</p></div>}
            {message.type === 'sticker' && sticker && <img src={sticker.src} alt={sticker.label} className="h-40 w-40 max-w-full object-contain drop-shadow-sm sm:h-44 sm:w-44" />}
            {editing ? <form onSubmit={saveEdit} className="min-w-[220px]"><textarea autoFocus value={editedBody} onChange={(event) => setEditedBody(event.target.value)} maxLength="10000" className={`w-full resize-y rounded-xl border px-3 py-2 text-sm focus:ring-2 ${message.is_mine ? 'border-white/20 bg-white/10 text-white focus:border-blue-200 focus:ring-blue-200/30' : 'border-slate-200 bg-white text-slate-700 focus:border-blue-400 focus:ring-blue-100'}`} /><div className="mt-2 flex justify-end gap-2"><button type="button" onClick={() => setEditing(false)} className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${message.is_mine ? 'text-blue-100 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100'}`}>Annuler</button><button type="submit" disabled={savingEdit || !editedBody.trim()} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white disabled:opacity-50"><Check size={12} />Enregistrer</button></div></form> : message.body && <p className="whitespace-pre-wrap break-words text-sm leading-6">{bodyParts.map((part, index) => /^https?:\/\//i.test(part)
                ? <a key={`${message.id}-link-${index}`} href={part} target="_blank" rel="noopener noreferrer" className={`break-all underline underline-offset-2 ${message.is_mine ? 'text-blue-200 hover:text-white' : 'text-[#2563EB] hover:text-blue-800'}`}>{part}</a>
                : <span key={`${message.id}-text-${index}`}>{part}</span>)}</p>}
            {message.attachment_name && <div className={`mt-3 rounded-xl p-2.5 ${message.is_mine ? 'bg-white/10' : 'bg-slate-50'}`}>
                {isImage && message.attachment_preview_url && <a href={message.attachment_preview_url} target="_blank" rel="noopener noreferrer" className="mb-2 block"><img src={message.attachment_preview_url} alt={message.attachment_name} loading="lazy" className="max-h-56 max-w-[min(100%,18rem)] rounded-lg object-contain" /></a>}
                <div className="flex items-center gap-2"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${message.is_mine ? 'bg-white/10 text-blue-100' : 'bg-blue-50 text-[#2563EB]'}`}>{isImage ? <Image size={15} /> : <FileText size={15} />}</span><span className="min-w-0 flex-1"><span className="block max-w-[220px] truncate text-xs font-semibold">{message.attachment_name}</span><span className={`mt-0.5 block text-[10px] ${message.is_mine ? 'text-blue-100/70' : 'text-slate-400'}`}>{fileSize(message.attachment_size)}</span></span>{isPdf && message.attachment_preview_url && <a href={message.attachment_preview_url} target="_blank" rel="noopener noreferrer" title="Aperçu PDF" className={`rounded-lg p-2 ${message.is_mine ? 'hover:bg-white/10' : 'hover:bg-blue-50'}`}><FileText size={15} /></a>}<a href={message.attachment_download_url} title="Télécharger" className={`rounded-lg p-2 ${message.is_mine ? 'hover:bg-white/10' : 'hover:bg-blue-50'}`}><ArrowDownToLine size={15} /></a></div>
            </div>}
            <div className={`mt-2 flex items-center justify-end gap-2 text-[9px] ${message.is_mine ? 'text-blue-100/65' : 'text-slate-400'}`}><span>{message.edited_at && 'Modifié · '}{messageTime(message.created_at)}</span>{message.is_mine && <span>{message.read_at ? 'Lu' : 'Envoyé'}</span>}</div>
            {!readOnly && <div className="absolute -top-2 right-2 flex rounded-lg bg-white p-0.5 text-slate-400 shadow-md sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100"><button type="button" aria-label="Répondre au message" title="Répondre" onClick={onReply} className="rounded-md p-1.5 transition hover:bg-blue-50 hover:text-[#2563EB]"><Reply size={13} /></button>{message.is_mine && message.type !== 'sticker' && <button type="button" aria-label="Modifier le message" title="Modifier" onClick={() => setEditing(true)} className="rounded-md p-1.5 transition hover:bg-blue-50 hover:text-[#2563EB]"><Pencil size={13} /></button>}<button type="button" aria-label="Supprimer le message" title="Supprimer" onClick={onDelete} className="rounded-md p-1.5 transition hover:bg-rose-50 hover:text-rose-600"><Trash2 size={13} /></button></div>}
        </article>
        {message.reactions?.length > 0 && <div className={`mt-1 flex flex-wrap gap-1 ${message.is_mine ? 'justify-end' : 'justify-start'}`}>
            {message.reactions.map((reaction) => readOnly
                ? <span key={reaction.emoji} className="rounded-full border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600">{reaction.emoji} <span className="text-[10px]">{reaction.count}</span></span>
                : <button key={reaction.emoji} type="button" onClick={() => onReact(reaction.emoji)} aria-label={`Réagir ${reaction.emoji}, ${reaction.count} réaction${reaction.count === 1 ? '' : 's'}`} className={`rounded-full border px-2 py-1 text-xs transition ${reaction.reacted_by_me ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200'}`}>{reaction.emoji} <span className="text-[10px]">{reaction.count}</span></button>)}
        </div>}
        {!readOnly && <div className={`relative mt-1 ${message.is_mine ? 'mr-1' : 'ml-1'}`}>
            <button type="button" aria-label="Réagir au message" aria-expanded={reactionPickerOpen} onClick={() => setReactionPickerOpen((open) => !open)} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-[#2563EB]"><Smile size={14} /></button>
            {reactionPickerOpen && <div className={`absolute bottom-full z-20 mb-1 flex max-w-[260px] flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ${message.is_mine ? 'right-0' : 'left-0'}`}>
                {reactionEmojis.map((emoji) => <button key={emoji} type="button" onClick={() => { onReact(emoji); setReactionPickerOpen(false); }} aria-label={`Réagir ${emoji}`} className="rounded-lg p-1.5 text-lg transition hover:bg-blue-50">{emoji}</button>)}
            </div>}
        </div>}
    </div>;
}

function EmojiPicker({ onSelect }) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('Tous');
    const categories = ['Tous', ...Object.keys(emojiGroups)];
    const query = search.trim().toLocaleLowerCase('fr');
    const filtered = emojiItems.filter((item) => (category === 'Tous' || item.category === category)
        && (!query || `${item.emoji} ${item.keywords} ${item.category}`.toLocaleLowerCase('fr').includes(query)));

    return <div className="absolute bottom-full left-0 z-30 mb-2 w-[min(330px,calc(100vw-2.5rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
        <label className="relative block"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un emoji" aria-label="Rechercher un emoji" className="form-control !py-2 !pl-9 text-xs" /></label>
        <div className="mt-2 flex gap-1 overflow-x-auto pb-1">{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${category === item ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-500 hover:bg-slate-50'}`}>{item}</button>)}</div>
        <div className="mt-2 grid max-h-52 grid-cols-8 gap-1 overflow-y-auto">
            {filtered.map((item, index) => <button key={`${item.emoji}-${index}`} type="button" title={item.keywords} onClick={() => onSelect(item.emoji)} className="rounded-lg p-1.5 text-xl transition hover:bg-blue-50">{item.emoji}</button>)}
            {!filtered.length && <p className="col-span-8 py-8 text-center text-xs text-slate-400">Aucun emoji trouvé</p>}
        </div>
    </div>;
}

function StickerPicker({ onSelect }) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('Tous');
    const categories = ['Tous', 'Animaux', 'Animés', 'Statiques'];
    const query = search.trim().toLocaleLowerCase('fr');
    const filtered = stickerLibrary.filter((sticker) => (category === 'Tous' || sticker.category === category)
        && (!query || `${sticker.label} ${sticker.keywords}`.toLocaleLowerCase('fr').includes(query)));

    return <div className="absolute bottom-full left-0 z-30 mb-2 w-[min(330px,calc(100vw-2.5rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl">
        <label className="relative block"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un sticker" aria-label="Rechercher un sticker" className="form-control !py-2 !pl-9 text-xs" /></label>
        <div className="mt-2 flex gap-1">{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${category === item ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-500 hover:bg-slate-50'}`}>{item}</button>)}</div>
        <p className="mt-2 px-1 text-[10px] text-slate-400">{filtered.length} stickers illustrés · PNG transparents et WebP animés</p>
        <div className="mt-2 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">
            {filtered.map((sticker) => <button key={sticker.key} type="button" onClick={() => onSelect(sticker)} className="group/sticker relative flex flex-col items-center rounded-xl border border-slate-100 bg-slate-50/70 p-2 transition hover:border-blue-200 hover:bg-blue-50">
                <img src={sticker.src} alt="" className="h-16 w-16 object-contain transition group-hover/sticker:scale-105" />
                <span className="mt-1 text-[10px] font-semibold text-slate-600">{sticker.label}</span>
                <span className="text-[8px] uppercase tracking-wide text-slate-400">{sticker.animated ? 'WebP animé' : sticker.category === 'Animaux' ? 'PNG illustré' : sticker.category}</span>
            </button>)}
            {!filtered.length && <p className="col-span-3 py-8 text-center text-xs text-slate-400">Aucun sticker trouvé</p>}
        </div>
    </div>;
}
