'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Paperclip,
  Plus,
  Users,
  Trash2,
  CheckCheck,
  Loader2,
  MessageCircle,
  FileText,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile } from '@/lib/security/validation';
import { formatRelativeTime } from '@/lib/utils';
import type { Conversation, Message, Profile } from '@/types/database';

interface MessengerClientProps {
  currentUserId: string;
  currentProfile: Profile | null;
  initialConversations: Conversation[];
  initialActiveId: string | null;
  availableContacts: Profile[];
}

export function MessengerClient({
  currentUserId,
  currentProfile,
  initialConversations,
  initialActiveId,
  availableContacts,
}: MessengerClientProps) {
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(
    initialActiveId || initialConversations[0]?.id || null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  // New chat modal
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [isGroupMode, setIsGroupMode] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<NonNullable<ReturnType<typeof createClient>>['channel']> | null>(null);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  const getConversationDisplay = (conv: Conversation) => {
    if (conv.is_group) {
      return {
        title: conv.title || 'Group Chat',
        avatar: conv.avatar_url,
        otherUserId: null,
      };
    }
    const other = conv.members?.find((m) => m.user_id !== currentUserId)?.profile;
    return {
      title: other?.full_name || other?.username || 'Direct Message',
      avatar: other?.avatar_url ?? null,
      otherUserId: other?.id ?? null,
    };
  };

  // Load messages + generate signed URLs for private attachments
  useEffect(() => {
    if (!activeId) return;
    const supabase = createClient();
    if (!supabase) return;

    let cancelled = false;
    const load = async () => {
      setLoadingMsgs(true);
      const { data } = await supabase
        .from('messages')
        .select('*, sender:profiles(*)')
        .eq('conversation_id', activeId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (cancelled) return;
      const list = (data as Message[]) ?? [];
      setMessages(list);
      setLoadingMsgs(false);

      // Update read cursor
      await supabase
        .from('conversation_members')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', activeId)
        .eq('user_id', currentUserId);

      // Resolve signed URLs for private bucket attachments
      const urlMap: Record<string, string> = {};
      for (const msg of list) {
        if (msg.attachment_path && !msg.is_deleted) {
          const { data: signed } = await supabase.storage
            .from('messages')
            .createSignedUrl(msg.attachment_path, 3600);
          if (signed?.signedUrl) urlMap[msg.id] = signed.signedUrl;
        }
      }
      if (!cancelled) setSignedUrls(urlMap);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [activeId, currentUserId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Realtime: messages + presence + typing indicator
  useEffect(() => {
    if (!activeId) return;
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`conv:${activeId}`, {
        config: { presence: { key: currentUserId } },
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeId}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as Message;
            const { data: sender } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', incoming.sender_id)
              .maybeSingle();
            if (incoming.attachment_path) {
              const { data: signed } = await supabase.storage
                .from('messages')
                .createSignedUrl(incoming.attachment_path, 3600);
              if (signed?.signedUrl) {
                setSignedUrls((prev) => ({ ...prev, [incoming.id]: signed.signedUrl }));
              }
            }
            setMessages((prev) =>
              prev.some((m) => m.id === incoming.id)
                ? prev
                : [...prev, { ...incoming, sender: (sender as Profile) ?? undefined }]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Message;
            setMessages((prev) =>
              prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
            );
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlineUsers(new Set(Object.keys(state)));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const who = (payload as { userId?: string; name?: string }) ?? {};
        if (!who.userId || who.userId === currentUserId) return;
        const label = who.name || 'Someone';
        setTypingUsers((prev) => (prev.includes(label) ? prev : [...prev, label]));
        setTimeout(() => {
          setTypingUsers((prev) => prev.filter((n) => n !== label));
        }, 2500);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [activeId, currentUserId]);

  const emitTyping = () => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'typing',
      payload: {
        userId: currentUserId,
        name: currentProfile?.full_name || currentProfile?.username || 'User',
      },
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !text.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    setSending(true);
    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: activeId,
        sender_id: currentUserId,
        content: text.trim(),
      })
      .select('*, sender:profiles(*)')
      .single();
    setSending(false);

    if (error || !data) {
      toast({ title: 'Message failed', description: error?.message, tone: 'error' });
      return;
    }

    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]));
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeId
          ? { ...c, last_message_preview: text.trim().slice(0, 80), last_message_at: new Date().toISOString() }
          : c
      )
    );
    setText('');
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeId) return;
    const check = validateUploadFile(file, 'message');
    if (!check.valid) {
      toast({ title: 'Unsupported attachment', description: check.error, tone: 'error' });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${activeId}/${currentUserId}/${Date.now()}-${cleanName}`;
    const { error: upErr } = await supabase.storage.from('messages').upload(path, file);
    if (upErr) {
      toast({ title: 'Attachment upload failed', description: upErr.message, tone: 'error' });
      return;
    }

    const attachmentType = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
      ? 'video'
      : 'file';

    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: activeId,
        sender_id: currentUserId,
        content: '',
        attachment_path: path,
        attachment_type: attachmentType,
        attachment_name: file.name,
        attachment_size: file.size,
      })
      .select('*, sender:profiles(*)')
      .single();

    if (error || !data) {
      toast({ title: 'Could not send file', description: error?.message, tone: 'error' });
      return;
    }

    const { data: signed } = await supabase.storage.from('messages').createSignedUrl(path, 3600);
    if (signed?.signedUrl) {
      setSignedUrls((prev) => ({ ...prev, [data.id]: signed.signedUrl }));
    }
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]));
    e.target.value = '';
  };

  const handleDeleteMessage = async (msgId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase
      .from('messages')
      .update({ is_deleted: true, content: 'This message was deleted' })
      .eq('id', msgId)
      .eq('sender_id', currentUserId);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, is_deleted: true, content: 'This message was deleted' } : m
      )
    );
  };

  const handleCreateConversation = async () => {
    const supabase = createClient();
    if (!supabase || selectedUserIds.length === 0) return;

    if (!isGroupMode && selectedUserIds.length === 1) {
      const { data: convId, error } = await supabase.rpc('get_or_create_direct_conversation', {
        other_user_id: selectedUserIds[0],
      });
      if (error || !convId) {
        toast({ title: 'Could not start chat', description: error?.message, tone: 'error' });
        return;
      }
      if (!conversations.some((c) => c.id === convId)) {
        const target = availableContacts.find((p) => p.id === selectedUserIds[0]);
        setConversations((prev) => [
          {
            id: convId,
            is_group: false,
            title: null,
            avatar_url: null,
            created_by: currentUserId,
            last_message_at: new Date().toISOString(),
            last_message_preview: null,
            members: target
              ? [{ user_id: target.id, role: 'member', last_read_at: new Date().toISOString(), profile: target }]
              : [],
          },
          ...prev,
        ]);
      }
      setActiveId(convId);
      setNewChatOpen(false);
      setSelectedUserIds([]);
      return;
    }

    // Group chat
    const { data: conv, error } = await supabase
      .from('conversations')
      .insert({
        is_group: true,
        title: groupTitle.trim() || 'Group Conversation',
        created_by: currentUserId,
      })
      .select('*')
      .single();

    if (error || !conv) {
      toast({ title: 'Could not create group chat', description: error?.message, tone: 'error' });
      return;
    }

    const memberRows = [currentUserId, ...selectedUserIds].map((uid) => ({
      conversation_id: conv.id,
      user_id: uid,
      role: uid === currentUserId ? 'admin' : 'member',
    }));
    await supabase.from('conversation_members').insert(memberRows);

    setConversations((prev) => [conv as Conversation, ...prev]);
    setActiveId(conv.id);
    setNewChatOpen(false);
    setGroupTitle('');
    setSelectedUserIds([]);
  };

  return (
    <div className="grid h-[calc(100vh-8.5rem)] min-h-[540px] overflow-hidden rounded-2xl border border-border bg-card/90 shadow-adx-card md:grid-cols-12">
      {/* Conversations List */}
      <div className="flex flex-col border-b border-border md:col-span-4 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h1 className="text-lg font-bold">Messages</h1>
          <Button size="sm" variant="secondary" onClick={() => setNewChatOpen(true)}>
            <Plus className="h-4 w-4" /> New
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No conversations yet. Start a new chat!
            </div>
          ) : (
            conversations.map((conv) => {
              const info = getConversationDisplay(conv);
              const isOnline = info.otherUserId ? onlineUsers.has(info.otherUserId) : false;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                    conv.id === activeId ? 'bg-brand-cyan/15 border border-brand-cyan/30' : 'hover:bg-secondary/60'
                  }`}
                >
                  <Avatar src={info.avatar} name={info.title} size="sm" online={isOnline} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-sm font-semibold">{info.title}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {formatRelativeTime(conv.last_message_at)}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {conv.last_message_preview || 'No messages yet'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Pane */}
      <div className="flex flex-col md:col-span-8">
        {!activeConv ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<MessageCircle className="h-6 w-6" />}
              title="Select a conversation"
              description="Choose an existing chat or start a real-time 1:1 or group conversation."
              action={<Button size="sm" onClick={() => setNewChatOpen(true)}>Start Conversation</Button>}
            />
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              {(() => {
                const info = getConversationDisplay(activeConv);
                const isOnline = info.otherUserId ? onlineUsers.has(info.otherUserId) : false;
                return (
                  <div className="flex items-center gap-3">
                    <Avatar src={info.avatar} name={info.title} size="sm" online={isOnline} />
                    <div>
                      <p className="text-sm font-bold">{info.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {typingUsers.length > 0
                          ? `${typingUsers.join(', ')} typing...`
                          : activeConv.is_group
                          ? `${activeConv.members?.length ?? 0} members`
                          : isOnline
                          ? 'Online'
                          : 'Offline'}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Messages Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {loadingMsgs ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-brand-cyan" />
                </div>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  Say hello! Messages deliver in real time.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === currentUserId;
                  const signedUrl = signedUrls[msg.id];
                  return (
                    <div
                      key={msg.id}
                      className={`group flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <Avatar
                          src={msg.sender?.avatar_url}
                          name={msg.sender?.full_name}
                          username={msg.sender?.username}
                          size="xs"
                        />
                      )}
                      <div
                        className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          isMine
                            ? 'bg-adx-gradient text-white'
                            : 'border border-border bg-secondary/60 text-foreground'
                        }`}
                      >
                        {!isMine && activeConv.is_group && (
                          <p className="mb-1 text-[10px] font-semibold text-brand-cyan">
                            {msg.sender?.full_name || msg.sender?.username}
                          </p>
                        )}
                        {msg.is_deleted ? (
                          <p className="italic opacity-70">Message deleted</p>
                        ) : (
                          <>
                            {signedUrl && msg.attachment_type === 'image' && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={signedUrl} alt="Attachment" className="mb-2 max-h-60 rounded-xl object-cover" />
                            )}
                            {signedUrl && msg.attachment_type === 'video' && (
                              <video src={signedUrl} controls className="mb-2 max-h-60 rounded-xl" />
                            )}
                            {signedUrl && msg.attachment_type === 'file' && (
                              <a
                                href={signedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mb-1 flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-xs underline"
                              >
                                <FileText className="h-4 w-4" />
                                {msg.attachment_name || 'Download file'}
                              </a>
                            )}
                            {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                          </>
                        )}

                        <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] opacity-70">
                          <span>{formatRelativeTime(msg.created_at)}</span>
                          {isMine && <CheckCheck className="h-3 w-3" />}
                          {isMine && !msg.is_deleted && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="opacity-0 transition group-hover:opacity-100"
                              title="Delete message"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-border p-3">
              <label
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
                title="Attach image or file"
              >
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  accept="image/*,video/mp4,application/pdf,text/plain"
                  className="hidden"
                  onChange={handleAttachFile}
                />
              </label>

              <Input
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  emitTyping();
                }}
                placeholder="Write a message..."
                className="flex-1"
              />

              <Button type="submit" size="icon" disabled={sending || !text.trim()}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </>
        )}
      </div>

      {/* New Chat Modal */}
      <Dialog
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="New Conversation"
        description="Start a private 1:1 chat or create a group conversation."
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={!isGroupMode ? 'default' : 'outline'}
              onClick={() => {
                setIsGroupMode(false);
                setSelectedUserIds([]);
              }}
            >
              Direct Chat
            </Button>
            <Button
              size="sm"
              variant={isGroupMode ? 'default' : 'outline'}
              onClick={() => {
                setIsGroupMode(true);
                setSelectedUserIds([]);
              }}
            >
              <Users className="h-4 w-4" /> Group Chat
            </Button>
          </div>

          {isGroupMode && (
            <Input
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Group conversation name..."
            />
          )}

          <div className="max-h-60 space-y-1.5 overflow-y-auto">
            {availableContacts.map((person) => {
              const checked = selectedUserIds.includes(person.id);
              return (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => {
                    if (isGroupMode) {
                      setSelectedUserIds((prev) =>
                        checked ? prev.filter((id) => id !== person.id) : [...prev, person.id]
                      );
                    } else {
                      setSelectedUserIds([person.id]);
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left ${
                    checked ? 'border-brand-cyan bg-brand-cyan/10' : 'border-border hover:bg-secondary/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar src={person.avatar_url} name={person.full_name} username={person.username} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{person.full_name || person.username}</p>
                      <p className="text-xs text-muted-foreground">@{person.username}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewChatOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateConversation} disabled={selectedUserIds.length === 0}>
              Start Chat
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
