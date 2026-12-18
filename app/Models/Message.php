<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Message extends Model
{
    use HasFactory;

    public const STICKER_KEYS = [
        'kwin-01',
        'runner',
        'dancer',
        'laughing',
        'clapping',
        'sunshine',
        'star',
        'heart',
        'party',
        'fatigue-travail',
        'developpeur-deborde',
        'personnage-pleure',
    ];

    public const STICKER_ANIMALS = ['cat', 'dog', 'fox', 'bear', 'rabbit', 'panda', 'frog', 'penguin', 'raccoon', 'tiger'];

    public const STICKER_ACTIONS = ['run', 'dance', 'laugh', 'cry', 'clap', 'sleep'];

    public const REACTION_EMOJIS = ['👍', '❤️', '😂', '😍', '🔥', '🏃‍♂️', '🏃‍♀️', '🚶‍♂️', '🚴‍♂️', '🤸‍♂️', '🕺', '💃', '🏋️‍♂️'];

    protected $fillable = [
        'conversation_id', 'sender_id', 'reply_to_id', 'body', 'attachment_path', 'attachment_name',
        'attachment_mime', 'attachment_size', 'read_at', 'deleted_for_everyone_at', 'type', 'sticker_key',
        'edited_at',
    ];

    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
            'deleted_for_everyone_at' => 'datetime',
            'edited_at' => 'datetime',
        ];
    }

    /** @return array<int, string> */
    public static function allowedStickerKeys(): array
    {
        $illustrated = [];
        foreach (self::STICKER_ANIMALS as $animal) {
            foreach (self::STICKER_ACTIONS as $action) {
                $illustrated[] = $animal.'-'.$action;
            }
        }

        return [...self::STICKER_KEYS, ...$illustrated, ...array_map(
            fn (string $action) => 'anim-'.$action,
            self::STICKER_ACTIONS,
        )];
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id')->withTrashed();
    }

    public function replyTo(): BelongsTo
    {
        return $this->belongsTo(self::class, 'reply_to_id');
    }

    public function hiddenBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'message_user_deletions')->withTimestamps();
    }

    public function reactions(): HasMany
    {
        return $this->hasMany(MessageReaction::class);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->whereNull('deleted_for_everyone_at')
            ->whereDoesntHave('hiddenBy', fn (Builder $users) => $users->where('users.id', $user->id));
    }

    public static function unreadCountFor(User $user): int
    {
        $directUnread = static::query()->whereNull('read_at')
            ->whereNull('deleted_for_everyone_at')
            ->where('sender_id', '<>', $user->id)
            ->whereHas('conversation', fn (Builder $conversations) => $conversations->forParticipant($user))
            ->whereDoesntHave('hiddenBy', fn (Builder $users) => $users->where('users.id', $user->id))
            ->count();

        $groupUnread = DB::table('messages as group_messages')
            ->join('conversation_participants as participants', 'participants.conversation_id', '=', 'group_messages.conversation_id')
            ->join('conversations', 'conversations.id', '=', 'group_messages.conversation_id')
            ->where('participants.user_id', $user->id)
            ->where('conversations.type', Conversation::TYPE_GROUP)
            ->whereNull('conversations.deleted_at')
            ->where('group_messages.sender_id', '<>', $user->id)
            ->whereNull('group_messages.deleted_for_everyone_at')
            ->where(fn ($query) => $query->whereNull('participants.last_read_message_id')
                ->orWhereColumn('group_messages.id', '>', 'participants.last_read_message_id'))
            ->whereNotExists(fn ($query) => $query->selectRaw('1')
                ->from('message_user_deletions')
                ->whereColumn('message_user_deletions.message_id', 'group_messages.id')
                ->where('message_user_deletions.user_id', $user->id))
            ->count();

        return $directUnread + $groupUnread;
    }
}
