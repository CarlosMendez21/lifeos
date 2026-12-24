import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellOff, Check, CheckCheck, ChevronRight, ExternalLink, Info, RefreshCw, RotateCcw, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateTimeLocal, relativeDayLabel } from '@/lib/utils';
import type { NotificationItem, NotificationsResponse } from '@/lib/types';
import { notificationMeta } from '@/lib/ui-maps';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';

const PRIORITY_LABEL: Record<string, { label: string; tone: string }> = {
  high: { label: 'Prioridad alta', tone: 'bg-danger/15 text-danger' },
  medium: { label: 'Prioridad media', tone: 'bg-warning/15 text-warning' },
  low: { label: 'Prioridad baja', tone: 'bg-elevated text-muted' },
};

type FilterKey = 'active' | 'unread' | 'all';

export default function NotificationsPage() {
  const { settings, today } = useApp();
  const timezone = settings.timezone || 'Europe/Madrid';
  const [filter, setFilter] = useState<FilterKey>('active');
  const [toDelete, setToDelete] = useState<NotificationItem | null>(null);
  const [confirmClear, setConfirmClear] = useState<'read' | 'dismissed' | null>(null);

  const url = filter === 'active' ? '/api/notifications?limit=200' : filter === 'unread' ? '/api/notifications?status=unread&limit=200' : '/api/notifications?status=all&limit=200';
  const { data, isLoading, isError, error, refetch, isFetching } = useApi<NotificationsResponse>(url, { refetchInterval: 60000 });

  const invalidate = ['/api/notifications', '/api/dashboard'];

  const generate = useApiMutation(() => api.post('/api/notifications/generate'), { invalidate, successMessage: (d: any) => (d?.created ? `${d.created} avisos nuevos generados` : 'Avisos revisados: no hay novedades') });
  const readAll = useApiMutation(() => api.post('/api/notifications/read-all'), { invalidate, successMessage: 'Todas las notificaciones marcadas como leídas' });
  const clear = useApiMutation((scope: 'read' | 'dismissed') => api.post('/api/notifications/clear', { scope }), {
    invalidate,
    successMessage: (d: any) => `${d?.count ?? 0} notificaciones limpiadas`,
    onSuccess: () => setConfirmClear(null),
  });
  const patch = useApiMutation((vars: { id: string; payload: { read?: boolean; dismissed?: boolean } }) => api.patch(`/api/notifications/${vars.id}`, vars.payload), { invalidate });
  const remove = useApiMutation((id: string) => api.delete(`/api/notifications/${id}`), {
    invalidate,
    successMessage: 'Notificación eliminada',
    onSuccess: () => setToDelete(null),
  });

  const items = useMemo(() => data?.items ?? [], [data]);
  const dismissedCount = items.filter((n) => n.dismissedAt).length;
  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const askPermission = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      await Notification.requestPermission();
      refetch();
    } catch {
      // El navegador puede no permitir la petición; se documenta como limitación.
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Notificaciones"
        description="Centro de avisos local: exámenes próximos, tareas, vencimientos, eventos, recordatorios de hábitos y presupuestos."
        icon={<Bell />}
        actions={
          <>
            <Button variant="secondary" onClick={() => generate.mutate(undefined as never)} loading={generate.isPending}>
              <RefreshCw /> Generar avisos
            </Button>
            <Button variant="secondary" onClick={() => readAll.mutate(undefined as never)} loading={readAll.isPending} disabled={(data?.unreadCount ?? 0) === 0}>
              <CheckCheck /> Marcar todas como leídas
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sin leer" value={data?.unreadCount ?? '—'} icon={<Bell />} color="#F2A65A" hint="activas pendientes de leer" />
        <Stat label="Activas" value={data?.activeCount ?? '—'} icon={<Bell />} color="#16B8A6" hint="ni leídas ni descartadas cuentan igual" />
        <Stat label="Descartadas" value={filter === 'all' ? dismissedCount : '—'} icon={<BellOff />} color="#94A6B2" hint="visibles en la pestaña «Todas»" />
        <Stat
          label="Notificaciones del sistema"
          value={typeof Notification === 'undefined' ? 'No disponibles' : permission === 'granted' ? 'Permiso concedido' : permission === 'denied' ? 'Bloqueadas' : 'Sin permiso'}
          icon={<Info />}
          color="#38BDF8"
          hint={settings.browserNotifications ? 'Avisos del navegador activados en Configuración' : 'Actívalas en Configuración → Notificaciones'}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
        <div className="flex items-center gap-1 rounded-xl border border-line/70 bg-card/70 p-1">
          {(
            [
              ['active', 'Activas'],
              ['unread', 'Sin leer'],
              ['all', 'Todas'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setFilter(key)} className={cn('rounded-lg px-3 py-1.5 text-xs font-medium transition-colors', filter === key ? 'bg-elevated text-fg shadow-sm' : 'text-muted hover:text-fg')}>
              {label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setConfirmClear('read')} disabled={(data?.unreadCount ?? 0) === 0 && filter !== 'all'}>
          <Trash2 /> Limpiar leídas
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirmClear('dismissed')}>
          <Trash2 /> Limpiar descartadas
        </Button>
        <span className="ml-auto flex flex-wrap items-center gap-2 text-[11px] text-muted">
          {isFetching && <span>Actualizando…</span>}
          {settings.browserNotifications && permission !== 'granted' && (
            <button type="button" onClick={askPermission} className="rounded-md border border-primary/40 px-2 py-1 font-medium text-primary hover:bg-primary/10">
              Permitir notificaciones del navegador
            </button>
          )}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={(error as any)?.message || 'Error al cargar las notificaciones'} onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title={filter === 'unread' ? 'No tienes notificaciones sin leer' : filter === 'all' ? 'No hay notificaciones' : 'Estás al día'}
          description="LifeOS genera avisos locales cuando se acercan exámenes, vencen tareas o proyectos, llegan eventos, toca un hábito o se supera un presupuesto. Se crean al abrir la app y cada minuto mientras esté abierta."
        />
      ) : (
        <ul className="space-y-2.5">
          {items.map((n) => {
            const meta = notificationMeta(n.type);
            const Icon = meta.icon;
            const prio = PRIORITY_LABEL[n.priority] ?? { label: 'Prioridad normal', tone: 'bg-elevated text-muted' };
            const isDismissed = Boolean(n.dismissedAt);
            const isUnread = !n.readAt && !isDismissed;
            return (
              <li key={n.id} className={cn('rounded-2xl border bg-card p-4 shadow-soft transition-colors', isDismissed ? 'border-line/50 opacity-65' : isUnread ? 'border-primary/25' : 'border-line/70')}>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}>
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread && <span className="size-2 rounded-full bg-primary" title="Sin leer" />}
                      <p className={cn('min-w-0 text-sm', isUnread ? 'font-semibold text-fg' : 'font-medium text-fg/85')}>{n.title}</p>
                      <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] text-muted">{meta.label}</span>
                      {n.priority === 'high' || n.priority === 'medium' ? <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-medium', prio.tone)}>{prio.label}</span> : null}
                      {isDismissed && <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] text-muted">Descartada</span>}
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">{n.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span>Creada: {formatDateTimeLocal(n.createdAt, timezone)}</span>
                      {n.dueAt && <span className="font-medium text-fg/80">Fecha clave: {n.dueAt.slice(0, 10)} ({relativeDayLabel(n.dueAt.slice(0, 10), today)})</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                    {n.link && (
                      <Button asChild variant="secondary" size="sm" onClick={() => { if (isUnread) patch.mutate({ id: n.id, payload: { read: true } }); }}>
                        <Link to={n.link}>
                          Abrir <ExternalLink />
                        </Link>
                      </Button>
                    )}
                    {!isDismissed && (
                      <Button variant="ghost" size="icon-sm" title={n.readAt ? 'Marcar como no leída' : 'Marcar como leída'} onClick={() => patch.mutate({ id: n.id, payload: { read: !n.readAt } })}>
                        <Check className={cn(!n.readAt && 'text-primary')} />
                      </Button>
                    )}
                    {!isDismissed ? (
                      <Button variant="ghost" size="icon-sm" title="Descartar (se conserva en «Todas»)" onClick={() => patch.mutate({ id: n.id, payload: { dismissed: true } })}>
                        <X />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="icon-sm" title="Restaurar notificación" onClick={() => patch.mutate({ id: n.id, payload: { dismissed: false, read: false } })}>
                        <RotateCcw />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon-sm" title="Eliminar definitivamente" className="hover:text-danger" onClick={() => setToDelete(n)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-2xl border border-line/70 bg-card p-4 text-[11px] leading-relaxed text-muted shadow-soft">
        <span className="font-medium text-fg">Cómo funcionan los avisos:</span> se generan en tu propio ordenador, sin servicios externos, según la antelación configurada en{' '}
        <Link to="/configuracion" className="font-medium text-primary hover:underline">
          Configuración → Notificaciones
        </Link>{' '}
        (exámenes, tareas, proyectos, eventos, hábitos y presupuestos). Son idempotentes: no se duplican. Las notificaciones del sistema operativo usan la API del navegador y solo pueden mostrarse con LifeOS abierto en una pestaña y con permiso concedido; con la aplicación cerrada no hay avisos.
      </div>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar esta notificación?"
        description={toDelete ? `Se eliminará «${toDelete.title}». Si el aviso sigue vigente, puede volver a generarse la próxima vez que LifeOS compruebe tus datos.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
      <ConfirmDialog
        open={!!confirmClear}
        onOpenChange={(o) => !o && setConfirmClear(null)}
        title={confirmClear === 'read' ? '¿Limpiar notificaciones leídas?' : '¿Limpiar notificaciones descartadas?'}
        description={confirmClear === 'read' ? 'Se eliminarán las notificaciones marcadas como leídas. Los avisos seguirán generándose mientras sigan vigentes.' : 'Se eliminarán las notificaciones descartadas. Si el aviso sigue vigente, puede regenerarse.'}
        confirmLabel="Limpiar"
        onConfirm={() => confirmClear && clear.mutate(confirmClear)}
        loading={clear.isPending}
      />
    </div>
  );
}
