'use client';

import React, { useState } from 'react';
import { Calendar, MapPin, Globe, Plus, Check, Star, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { sanitizeExternalUrl } from '@/lib/security/validation';
import type { Profile, SocialEvent } from '@/types/database';

export function EventsClient({
  currentUserId,
  currentProfile,
  initialEvents,
}: {
  currentUserId: string;
  currentProfile: Profile | null;
  initialEvents: SocialEvent[];
}) {
  const { toast } = useToast();
  const [events, setEvents] = useState<SocialEvent[]>(initialEvents);
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventType, setEventType] = useState<'in_person' | 'online' | 'hybrid'>('online');
  const [location, setLocation] = useState('');
  const [onlineUrl, setOnlineUrl] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [category, setCategory] = useState('Tech & AI');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !startsAt) return;

    setCreating(true);
    const { data, error } = await supabase
      .from('events')
      .insert({
        creator_id: currentUserId,
        title: title.trim(),
        description: description.trim(),
        event_type: eventType,
        location: location.trim() || null,
        online_url: sanitizeExternalUrl(onlineUrl),
        starts_at: new Date(startsAt).toISOString(),
        category,
      })
      .select('*')
      .single();

    if (error || !data) {
      setCreating(false);
      toast({ title: 'Could not create event', description: error?.message, tone: 'error' });
      return;
    }

    await supabase.from('event_attendees').insert({
      event_id: data.id,
      user_id: currentUserId,
      status: 'going',
    });

    setCreating(false);
    setEvents((prev) => [
      { ...(data as SocialEvent), creator: currentProfile ?? undefined, my_rsvp: 'going' },
      ...prev,
    ]);
    setCreateOpen(false);
    setTitle('');
    setDescription('');
    setLocation('');
    setOnlineUrl('');
    setStartsAt('');
    toast({ title: 'Event created!', tone: 'success' });
  };

  const setRsvp = async (event: SocialEvent, status: 'going' | 'interested') => {
    const supabase = createClient();
    if (!supabase) return;

    if (event.my_rsvp === status) {
      await supabase
        .from('event_attendees')
        .delete()
        .eq('event_id', event.id)
        .eq('user_id', currentUserId);
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === event.id
            ? {
                ...ev,
                my_rsvp: null,
                going_count: status === 'going' ? Math.max(0, ev.going_count - 1) : ev.going_count,
                interested_count:
                  status === 'interested' ? Math.max(0, ev.interested_count - 1) : ev.interested_count,
              }
            : ev
        )
      );
      return;
    }

    await supabase
      .from('event_attendees')
      .upsert({ event_id: event.id, user_id: currentUserId, status }, { onConflict: 'event_id,user_id' });

    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== event.id) return ev;
        const wasGoing = ev.my_rsvp === 'going';
        const wasInterested = ev.my_rsvp === 'interested';
        return {
          ...ev,
          my_rsvp: status,
          going_count: ev.going_count + (status === 'going' ? 1 : 0) - (wasGoing ? 1 : 0),
          interested_count:
            ev.interested_count + (status === 'interested' ? 1 : 0) - (wasInterested ? 1 : 0),
        };
      })
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Calendar className="h-6 w-6 text-brand-cyan" /> Events
          </h1>
          <p className="text-sm text-muted-foreground">Discover live streams, meetups, and community gatherings.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Create Event
        </Button>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-6 w-6" />}
          title="No upcoming events"
          description="Host a virtual meetup, creator AMA, or local gathering."
          action={<Button onClick={() => setCreateOpen(true)}>Host an Event</Button>}
        />
      ) : (
        <div className="space-y-4">
          {events.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Badge variant="default" className="mb-2">
                      {new Date(ev.starts_at).toLocaleString('en-US', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </Badge>
                    <h2 className="text-lg font-bold">{ev.title}</h2>
                  </div>
                  <Badge variant="outline">{ev.event_type.replace('_', ' ')}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{ev.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                  {ev.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-brand-cyan" /> {ev.location}
                    </span>
                  )}
                  {ev.online_url && (
                    <a href={ev.online_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-cyan hover:underline">
                      <Globe className="h-3.5 w-3.5" /> Event Link
                    </a>
                  )}
                  <span>{ev.going_count} going • {ev.interested_count} interested</span>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant={ev.my_rsvp === 'going' ? 'default' : 'outline'}
                    onClick={() => setRsvp(ev, 'going')}
                  >
                    <Check className="h-3.5 w-3.5" /> Going
                  </Button>
                  <Button
                    size="sm"
                    variant={ev.my_rsvp === 'interested' ? 'secondary' : 'outline'}
                    onClick={() => setRsvp(ev, 'interested')}
                  >
                    <Star className="h-3.5 w-3.5" /> Interested
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Event">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" required />
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Agenda, speakers, what to expect..." required />
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={eventType} onChange={(e) => setEventType(e.target.value as 'in_person' | 'online' | 'hybrid')} className="rounded-xl border border-input bg-background px-3 py-2 text-sm">
              <option value="online">Online</option>
              <option value="in_person">In Person</option>
              <option value="hybrid">Hybrid</option>
            </select>
            <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
          </div>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Venue or city (optional)" />
          <Input value={onlineUrl} onChange={(e) => setOnlineUrl(e.target.value)} placeholder="Online meeting / stream URL (optional)" />
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={creating}>
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Event
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
