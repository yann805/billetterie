import { useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/client';
import { Button, Card, EmptyState, Input, Modal, PageHeader, Spinner } from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';

export function AdminCategoriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const { data: categories, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.eventLabels(),
  });

  const refreshCategories = () => queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });

  const create = useMutation({
    mutationFn: (name: string) => adminApi.createEventLabel(name),
    onSuccess: () => {
      setNewName('');
      refreshCategories();
      toast.success('Catégorie créée');
    },
    onError: (error: Error) => toast.error(error.message || 'Impossible de créer la catégorie'),
  });

  const update = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => adminApi.updateEventLabel(id, name),
    onSuccess: () => {
      setEditing(null);
      refreshCategories();
      queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('Catégorie mise à jour');
    },
    onError: (error: Error) => toast.error(error.message || 'Impossible de modifier la catégorie'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteEventLabel(id),
    onSuccess: () => {
      setDeleteTarget(null);
      refreshCategories();
      toast.success('Catégorie supprimée');
    },
    onError: (error: Error) => toast.error(error.message || 'Impossible de supprimer la catégorie'),
  });

  return (
    <div>
      <PageHeader title="Catégories" subtitle="Gérez les catégories utilisées pour classer les événements" />

      <Card className="mb-6 p-5">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (newName.trim()) create.mutate(newName.trim());
          }}
        >
          <Input
            label="Nouvelle catégorie"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            maxLength={60}
            placeholder="Ex. Musique"
          />
          <Button type="submit" loading={create.isPending} disabled={!newName.trim()} icon={<Plus className="h-4 w-4" />}>
            Ajouter
          </Button>
        </form>
      </Card>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size={36} /></div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-sm text-red-600">Impossible de charger les catégories.</p>
          <Button className="mt-3" variant="secondary" onClick={() => refetch()}>Réessayer</Button>
        </Card>
      ) : categories?.length ? (
        <div className="space-y-3">
          {categories.map((category) => (
            <Card key={category.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              {editing?.id === category.id ? (
                <>
                  <Input
                    aria-label="Nom de la catégorie"
                    value={editing.name}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    maxLength={60}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={update.isPending}
                      disabled={!editing.name.trim()}
                      onClick={() => update.mutate({ id: editing.id, name: editing.name.trim() })}
                      icon={<Check className="h-4 w-4" />}
                    >
                      Enregistrer
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)} icon={<X className="h-4 w-4" />}>
                      Annuler
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <Tag className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink-900">{category.name}</p>
                      <p className="text-sm text-ink-500">
                        {category.eventCount
                          ? `Utilisée par ${category.eventCount} événement${category.eventCount > 1 ? 's' : ''}`
                          : 'Aucun événement associé'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setEditing({ id: category.id, name: category.name })}
                      icon={<Pencil className="h-3.5 w-3.5" />}
                    >
                      Modifier
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600"
                      disabled={category.eventCount > 0}
                      title={category.eventCount > 0 ? 'Modifiez ou archivez les événements associés avant de supprimer' : undefined}
                      onClick={() => setDeleteTarget({ id: category.id, name: category.name })}
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                    >
                      Supprimer
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Tag className="h-12 w-12" />}
          title="Aucune catégorie"
          description="Ajoutez une catégorie pour pouvoir l’attribuer aux événements."
        />
      )}

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Supprimer la catégorie">
        <p className="text-ink-600">
          Voulez-vous supprimer la catégorie « {deleteTarget?.name} » ? Cette action est irréversible.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Annuler</Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => deleteTarget && remove.mutate(deleteTarget.id)}
          >
            Supprimer
          </Button>
        </div>
      </Modal>
    </div>
  );
}
