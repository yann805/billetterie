import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Trash2, Plus, Upload, Image as ImageIcon, X } from 'lucide-react';
import { adminApi, uploadMedia } from '../../api/client';
import { Button, Input, Textarea, Select, Card, Spinner, PageHeader, Badge } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { formatPrice } from '../../lib/utils';

export function AdminEventFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const isEdit = !!id && id !== 'new';

  const [form, setForm] = useState({
    name: '', category: '', description: '', longDescription: '',
    organizer: '', venue: '', city: '', address: '', country: 'Côte d’Ivoire',
    startDate: '', endDate: '', doorTime: '',
    currency: 'XOF', priceFrom: 5000, totalSeats: 0,
    status: 'draft', isFeatured: false,
    salesOpenAt: '', salesCloseAt: '',
    conditionsAccess: '', practicalInfo: '', tags: '',
  });
  const [coverImage, setCoverImage] = useState<any>(null);
  const [gallery, setGallery] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [newCat, setNewCat] = useState({ name: '', price: 0, totalSeats: 0, color: '#2563eb' });

  const { data: existing } = useQuery({
    queryKey: ['admin', 'event', id],
    queryFn: () => adminApi.getEvent(id!),
    enabled: isEdit,
  });
  const { data: eventLabels, isLoading: labelsLoading } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.eventLabels(),
  });
  const { data: cats } = useQuery({
    queryKey: ['admin', 'event', id, 'categories'],
    queryFn: () => adminApi.listCategories(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing) {
      setForm({
        name: existing.name ?? '', category: existing.category ?? 'Musique',
        description: existing.description ?? '', longDescription: existing.longDescription ?? '',
        organizer: existing.organizer ?? '', venue: existing.venue ?? '',
        city: existing.city ?? '', address: existing.address ?? '',
        country: existing.country ?? 'Côte d’Ivoire',
        startDate: toInputDate(existing.startDate), endDate: toInputDate(existing.endDate),
        doorTime: existing.doorTime ? toInputDate(existing.doorTime) : '',
        currency: existing.currency ?? 'XOF', priceFrom: existing.priceFrom ?? 0,
        totalSeats: existing.totalSeats ?? 0,
        status: existing.status ?? 'draft', isFeatured: existing.isFeatured ?? false,
        salesOpenAt: existing.salesOpenAt ? toInputDate(existing.salesOpenAt) : '',
        salesCloseAt: existing.salesCloseAt ? toInputDate(existing.salesCloseAt) : '',
        conditionsAccess: existing.conditionsAccess ?? '',
        practicalInfo: existing.practicalInfo ?? '',
        tags: (existing.tags ?? []).join(', '),
      });
      setCoverImage(existing.coverImage ?? null);
      setGallery(existing.galleryImages ?? []);
    }
  }, [existing]);

  useEffect(() => { if (cats) setCategories(cats); }, [cats]);
  useEffect(() => {
    if (!isEdit && !form.category && eventLabels?.length) {
      setForm((current) => ({ ...current, category: eventLabels[0].name }));
    }
  }, [eventLabels, form.category, isEdit]);

  const set = (k: keyof typeof form) => (e: any) => {
    const val = e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setForm((f) => ({ ...f, [k]: val }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        coverImage,
        galleryImages: gallery,
      };
      let saved: any;
      if (isEdit) saved = await adminApi.updateEvent(id!, payload);
      else saved = await adminApi.createEvent(payload);
      toast.success(isEdit ? 'Événement mis à jour' : 'Événement créé');
      qc.invalidateQueries({ queryKey: ['admin', 'events'] });
      navigate('/admin/events');
    } catch (err: any) {
      toast.error(err.message ?? 'Échec');
    } finally {
      setSaving(false);
    }
  };

  const onUploadCover = async (file: File) => {
    if (!isEdit) { toast.error('Enregistrez d’abord l’événement avant d’ajouter des médias.'); return; }
    setUploading(true);
    try {
      const res = await uploadMedia(id!, file);
      setCoverImage(res);
      toast.success('Image de couverture ajoutée');
    } catch (err: any) { toast.error(err.message ?? 'Échec upload'); }
    finally { setUploading(false); }
  };

  const onUploadGallery = async (file: File) => {
    if (!isEdit) { toast.error('Enregistrez d’abord l’événement.'); return; }
    setUploading(true);
    try {
      const res = await uploadMedia(id!, file);
      setGallery((g) => [...g, res]);
      toast.success('Image ajoutée à la galerie');
    } catch (err: any) { toast.error(err.message); }
    finally { setUploading(false); }
  };

  const addCategory = async () => {
    if (!isEdit) { toast.error('Enregistrez d’abord l’événement.'); return; }
    if (!newCat.name || newCat.totalSeats <= 0) { toast.error('Nom et nombre de places requis'); return; }
    try {
      const c = await adminApi.createCategory(id!, { ...newCat, currency: form.currency });
      setCategories((cs) => [...cs, c]);
      setNewCat({ name: '', price: 0, totalSeats: 0, color: '#2563eb' });
      toast.success('Catégorie ajoutée');
    } catch (err: any) { toast.error(err.message); }
  };

  const removeCategory = async (catId: string) => {
    try {
      await adminApi.deleteCategory(id!, catId);
      setCategories((cs) => cs.filter((c) => c.id !== catId));
      toast.success('Catégorie supprimée');
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Modifier l’événement' : 'Nouvel événement'}
        subtitle={isEdit ? existing?.name : 'Créez un nouvel événement culturel'}
        action={<Button variant="secondary" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/admin/events')}>Retour</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Informations générales</h2>
            <div className="space-y-4">
              <Input label="Nom de l’événement" value={form.name} onChange={set('name')} />
              <div className="grid grid-cols-2 gap-3">
                <Select label="Catégorie" value={form.category} onChange={set('category')} disabled={labelsLoading}>
                  <option value="">Choisir une catégorie</option>
                  {eventLabels?.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
                  {form.category && !eventLabels?.some((category) => category.name === form.category) && (
                    <option value={form.category}>{form.category}</option>
                  )}
                </Select>
                <Input label="Organisateur" value={form.organizer} onChange={set('organizer')} />
              </div>
              {!eventLabels?.length && !labelsLoading && (
                <p className="text-sm text-amber-700">
                  Aucune catégorie disponible. <Link className="font-medium underline" to="/admin/categories">Créer une catégorie</Link> avant l’événement.
                </p>
              )}
              <Textarea label="Description courte" value={form.description} onChange={set('description')} />
              <Textarea label="Description détaillée" value={form.longDescription} onChange={set('longDescription')} className="min-h-[140px]" />
              <Input label="Tags (séparés par virgules)" value={form.tags} onChange={set('tags')} placeholder="musique, live, festival" />
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Date et lieu</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input label="Date de début" type="datetime-local" value={form.startDate} onChange={set('startDate')} />
              <Input label="Date de fin" type="datetime-local" value={form.endDate} onChange={set('endDate')} />
              <Input label="Ouverture des portes" type="datetime-local" value={form.doorTime} onChange={set('doorTime')} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <Input label="Lieu" value={form.venue} onChange={set('venue')} />
              <Input label="Ville" value={form.city} onChange={set('city')} />
              <Input label="Adresse" value={form.address} onChange={set('address')} />
              <Input label="Pays" value={form.country} onChange={set('country')} />
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Ventes et tarification</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Select label="Statut" value={form.status} onChange={set('status')}>
                <option value="draft">Brouillon</option>
                <option value="published">Publié</option>
                <option value="sales_open">Ventes ouvertes</option>
                <option value="sales_closed">Ventes fermées</option>
                <option value="completed">Terminé</option>
                <option value="cancelled">Annulé</option>
              </Select>
              <Input label="Prix à partir de" type="number" value={form.priceFrom} onChange={set('priceFrom')} />
              <Input label="Devise" value={form.currency} onChange={set('currency')} />
              <Input label="Places totales" type="number" value={form.totalSeats} onChange={set('totalSeats')} />
              <Input label="Ouverture ventes" type="datetime-local" value={form.salesOpenAt} onChange={set('salesOpenAt')} />
              <Input label="Fermeture ventes" type="datetime-local" value={form.salesCloseAt} onChange={set('salesCloseAt')} />
              <label className="flex items-center gap-2 mt-6">
                <input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} className="h-4 w-4 rounded" />
                <span className="text-sm">À la une</span>
              </label>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Informations pratiques</h2>
            <div className="space-y-3">
              <Textarea label="Informations pratiques" value={form.practicalInfo} onChange={set('practicalInfo')} />
              <Textarea label="Conditions d’accès" value={form.conditionsAccess} onChange={set('conditionsAccess')} />
            </div>
          </Card>
        </div>

        {/* Right column: media + categories */}
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Image de couverture</h2>
            {coverImage ? (
              <div className="relative">
                <img src={coverImage.url} alt="cover" className="rounded-xl w-full aspect-video object-cover" />
                <button onClick={() => setCoverImage(null)} className="absolute top-2 right-2 bg-white rounded-full p-1 shadow"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <label className="block border-2 border-dashed border-ink-200 rounded-xl p-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50 transition-colors">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUploadCover(e.target.files[0])} />
                <ImageIcon className="h-8 w-8 mx-auto text-ink-400 mb-2" />
                <p className="text-sm text-ink-600">{uploading ? 'Téléversement…' : 'Cliquer pour téléverser'}</p>
              </label>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Galerie</h2>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {gallery.map((img, i) => (
                <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
                  <img src={img.url} alt={img.name} className="h-full w-full object-cover" />
                  <button onClick={() => setGallery((g) => g.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 bg-white/90 rounded-full p-0.5"><X className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
            <label className="block border-2 border-dashed border-ink-200 rounded-xl p-3 text-center cursor-pointer hover:border-brand-400">
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUploadGallery(e.target.files[0])} />
              <span className="text-xs text-ink-600 flex items-center justify-center gap-1"><Upload className="h-3.5 w-3.5" /> Ajouter une image</span>
            </label>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Catégories de billets</h2>
            <div className="space-y-2 mb-4">
              {categories.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2 rounded-lg border border-ink-100">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-ink-500">{formatPrice(c.price, c.currency)} · {c.totalSeats} places</p>
                    </div>
                  </div>
                  <button onClick={() => removeCategory(c.id)} className="text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
            <div className="space-y-2 border-t border-ink-100 pt-3">
              <Input placeholder="Nom catégorie" value={newCat.name} onChange={(e) => setNewCat((c) => ({ ...c, name: e.target.value }))} />
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" placeholder="Prix" value={newCat.price} onChange={(e) => setNewCat((c) => ({ ...c, price: +e.target.value }))} />
                <Input type="number" placeholder="Places" value={newCat.totalSeats} onChange={(e) => setNewCat((c) => ({ ...c, totalSeats: +e.target.value }))} />
              </div>
              <div className="flex items-center gap-2">
                <input type="color" value={newCat.color} onChange={(e) => setNewCat((c) => ({ ...c, color: e.target.value }))} className="h-9 w-12 rounded" />
                <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={addCategory}>Ajouter</Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={() => navigate('/admin/events')}>Annuler</Button>
        <Button onClick={save} loading={saving} disabled={!form.category} icon={<Save className="h-4 w-4" />}>{isEdit ? 'Enregistrer' : 'Créer l’événement'}</Button>
      </div>
    </div>
  );
}

function toInputDate(d: any): string {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  const tz = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tz).toISOString().slice(0, 16);
}
