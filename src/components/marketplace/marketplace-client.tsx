'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Plus, MapPin, MessageCircle, Search, Info, Loader2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile } from '@/lib/security/validation';
import type { MarketplaceListing, Profile } from '@/types/database';

const CATEGORIES = ['All', 'Electronics', 'Creator Gear', 'Home & Office', 'Fashion', 'Vehicles', 'Services'];

export function MarketplaceClient({
  currentUserId,
  currentProfile,
  initialListings,
}: {
  currentUserId: string;
  currentProfile: Profile | null;
  initialListings: MarketplaceListing[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [listings, setListings] = useState<MarketplaceListing[]>(initialListings);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [itemCategory, setItemCategory] = useState('Electronics');
  const [condition, setCondition] = useState<MarketplaceListing['condition']>('good');
  const [location, setLocation] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = listings.filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const matchesQuery =
      !query.trim() ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.location.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    setSubmitting(true);
    const images: string[] = [];
    if (imageFile) {
      const check = validateUploadFile(imageFile, 'marketplace');
      if (!check.valid) {
        setSubmitting(false);
        toast({ title: 'Invalid image', description: check.error, tone: 'error' });
        return;
      }
      const ext = imageFile.name.split('.').pop() || 'jpg';
      const path = `${currentUserId}/item-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('marketplace').upload(path, imageFile);
      if (!upErr) {
        images.push(supabase.storage.from('marketplace').getPublicUrl(path).data.publicUrl);
      }
    }

    const { data, error } = await supabase
      .from('marketplace_listings')
      .insert({
        seller_id: currentUserId,
        title: title.trim(),
        description: description.trim(),
        price: Number(price) || 0,
        category: itemCategory,
        condition,
        location: location.trim(),
        images,
      })
      .select('*')
      .single();

    setSubmitting(false);
    if (error || !data) {
      toast({ title: 'Could not create listing', description: error?.message, tone: 'error' });
      return;
    }

    setListings((prev) => [{ ...(data as MarketplaceListing), seller: currentProfile ?? undefined }, ...prev]);
    setCreateOpen(false);
    setTitle('');
    setDescription('');
    setPrice('');
    setLocation('');
    setImageFile(null);
    toast({ title: 'Listing published!', tone: 'success' });
  };

  const contactSeller = async (sellerId: string) => {
    if (sellerId === currentUserId) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
      other_user_id: sellerId,
    });
    if (error || !data) return;
    router.push(`/messages?c=${data}`);
  };

  const markSold = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('marketplace_listings').update({ status: 'sold' }).eq('id', id);
    setListings((prev) => prev.map((l) => (l.id === id ? { ...l, status: 'sold' } : l)));
    toast({ title: 'Marked as sold', tone: 'info' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <ShoppingBag className="h-6 w-6 text-brand-cyan" /> Marketplace
          </h1>
          <p className="text-sm text-muted-foreground">Buy, sell, and discover items in your community.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Create Listing
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
        <span>
          ADX Connect Marketplace connects buyers and sellers directly via Messenger. No online payments are processed on-platform.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search listings or locations..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                category === c ? 'bg-adx-gradient text-white' : 'border border-border text-muted-foreground'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="No listings match your filter"
          description="Create a listing or broaden your search criteria."
          action={<Button onClick={() => setCreateOpen(true)}>Post an Item</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="relative h-44 w-full bg-secondary/50">
                {item.images?.[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.images[0]} alt={item.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <ShoppingBag className="h-10 w-10 opacity-40" />
                  </div>
                )}
                <Badge className="absolute left-3 top-3 bg-black/75 text-white" variant="outline">
                  {item.status === 'sold' ? 'SOLD' : `$${Number(item.price).toLocaleString()}`}
                </Badge>
              </div>
              <CardContent className="space-y-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate text-base font-bold">{item.title}</h2>
                    <Badge variant="secondary">{item.condition.replace('_', ' ')}</Badge>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 text-brand-cyan" /> {item.location} • {item.category}
                  </p>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <Avatar src={item.seller?.avatar_url} name={item.seller?.full_name} username={item.seller?.username} size="xs" />
                    <span className="text-xs font-medium">@{item.seller?.username}</span>
                  </div>
                  {item.seller_id === currentUserId ? (
                    item.status === 'active' && (
                      <Button size="sm" variant="outline" onClick={() => markSold(item.id)}>
                        Mark Sold
                      </Button>
                    )
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => contactSeller(item.seller_id)}>
                      <MessageCircle className="h-3.5 w-3.5" /> Contact
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Marketplace Listing">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Item title" required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (USD)" required />
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City / Location" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-2 text-sm">
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={condition} onChange={(e) => setCondition(e.target.value as MarketplaceListing['condition'])} className="rounded-xl border border-input bg-background px-3 py-2 text-sm">
              <option value="new">New</option>
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
            </select>
          </div>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Condition, specs, pickup details..." required />
          <Input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Publish Listing
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
