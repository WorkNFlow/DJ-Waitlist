import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getRoom, updateRequestStatus, getWebSocketUrl } from '../api/client';
import type { Room, SongRequest, RequestStatus, WSMessage } from '../types';
import { RequestCard } from '../components/RequestCard';
import { QrCodeModal } from '../components/QrCodeModal';
import { playNotificationSound, playFaderClick } from '../utils/helpers';
import {
  QrCode,
  Radio,
  Music,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  Disc3,
} from 'lucide-react';

type TabType = 'queue' | 'history';

export const DjRoomPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();

  const [room, setRoom] = useState<Room | null>(null);
  const [requests, setRequests] = useState<SongRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // WebSocket статус
  const [wsStatus, setWsStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting');

  // Вкладки и фильтрация
  const [activeTab, setActiveTab] = useState<TabType>('queue');
  const [searchQuery, setSearchQuery] = useState('');

  // Модалка QR-кода
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  // ID последнего поступившего заказа для анимации подсветки
  const [newestRequestId, setNewestRequestId] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUnmountedRef = useRef(false);

  // Ручная перезагрузка данных
  const fetchRoomData = async () => {
    if (!code) return;
    try {
      const data = await getRoom(code);
      setRoom(data.room);
      setRequests(data.requests || []);
      setError(null);
    } catch {
      setError(`Комната #${code} не найдена`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (!code) return;

    getRoom(code)
      .then((data) => {
        if (!isMounted) return;
        setRoom(data.room);
        setRequests(data.requests || []);
        setError(null);
      })
      .catch(() => {
        if (!isMounted) return;
        setError(`Комната #${code} не найдена`);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [code]);

  // Подключение к WebSocket с автореконнектом
  useEffect(() => {
    if (!code) return;
    isUnmountedRef.current = false;

    const connectWs = () => {
      if (isUnmountedRef.current) return;

      const wsUrl = getWebSocketUrl(code);
      setWsStatus('connecting');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) return;
        setWsStatus('connected');
      };

      ws.onmessage = (event) => {
        if (isUnmountedRef.current) return;
        try {
          const data: WSMessage = JSON.parse(event.data);
          if (data.type === 'new_request' && data.payload) {
            const incoming = data.payload;
            setRequests((prev) => {
              if (prev.some((r) => r.id === incoming.id)) {
                return prev;
              }
              return [incoming, ...prev];
            });

            // Подсветка нового заказа
            setNewestRequestId(incoming.id);
            setTimeout(() => {
              setNewestRequestId(null);
            }, 6000);

            // Звуковой сигнал
            playNotificationSound();
          } else if (data.type === 'status_updated' && data.payload) {
            const updated = data.payload;
            setRequests((prev) =>
              prev.map((r) => (r.id === updated.id ? updated : r)),
            );
          }
        } catch {
          // Игнорируем поврежденные фреймы
        }
      };

      ws.onclose = () => {
        if (isUnmountedRef.current) return;
        setWsStatus('disconnected');
        reconnectTimeoutRef.current = setTimeout(() => {
          connectWs();
        }, 3000);
      };

      ws.onerror = (err) => {
        console.warn('[WS] WebSocket error in DJ room:', err);
      };
    };

    connectWs();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [code]);

  // Смена статуса трека
  const handleUpdateStatus = async (id: number, status: RequestStatus) => {
    if (!code) return;

    const previousRequests = [...requests];
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r)),
    );

    try {
      await updateRequestStatus(code, id, status);
    } catch (err: unknown) {
      setRequests(previousRequests);
      alert(err instanceof Error ? err.message : 'Не удалось обновить статус трека');
    }
  };

  // Фильтрация
  const queueRequests = requests.filter((r) => r.status === 'pending');
  const historyRequests = requests.filter(
    (r) => r.status === 'played' || r.status === 'rejected',
  );

  const displayedList = (activeTab === 'queue' ? queueRequests : historyRequests).filter(
    (r) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.song_text.toLowerCase().includes(q) ||
        (r.guest_name && r.guest_name.toLowerCase().includes(q))
      );
    },
  );

  if (loading) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center p-4">
        <Disc3 className="w-12 h-12 text-accent animate-vinyl-spin mb-4" />
        <p className="text-ink-2 font-medium text-sm">
          Запуск DJ-пульта
        </p>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center p-4 text-center">
        <div className="w-12 h-12 rounded-card bg-error-bg border border-error-rule text-error flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-extrabold text-ink mb-2">{error || 'Комната не найдена'}</h2>
        <p className="text-sm text-muted mb-6 max-w-sm">
          Возможно, сессия была завершена или сервер перезагрузился. Вы можете создать новую комнату на главной.
        </p>
        <Link
          to="/"
          className="px-5 py-2.5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm transition-colors"
        >
          На главную
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-dvh pb-16 flex flex-col">
      {/* Главная DJ-панель */}
      <header className="sticky top-0 z-30 bg-paper border-b border-rule px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        {/* Левая часть: лого, комната, соединение */}
        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            to="/"
            title="DJ Request"
            className="flex items-center gap-2 text-ink hover:text-accent transition-colors cursor-pointer"
          >
            <Radio className="w-5 h-5 text-accent" />
            <span className="hidden md:inline font-extrabold text-base tracking-tight">
              DJ REQUEST
            </span>
          </Link>

          <div className="h-5 w-px bg-rule hidden sm:block" />

          {/* Номер комнаты */}
          <div className="flex items-center gap-2 bg-paper-2 border border-rule px-3 py-1.5 rounded-[var(--radius-control)]">
            <span className="text-xs text-muted font-medium hidden sm:inline">
              Комната
            </span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-accent tabular-nums">
              #{room.code}
            </span>
          </div>

          {/* Статус WebSocket-соединения */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-control)] bg-paper-2 border border-rule" role="status">
            {wsStatus === 'connected' ? (
              <>
                <div className="flex items-end gap-0.5 h-3.5 w-4" aria-hidden="true">
                  <div className="w-1 h-full bg-success rounded-full animate-eq-1" />
                  <div className="w-1 h-full bg-success rounded-full animate-eq-2" />
                  <div className="w-1 h-full bg-success rounded-full animate-eq-3" />
                </div>
                <span className="text-success text-xs font-semibold hidden sm:inline">
                  На связи
                </span>
              </>
            ) : wsStatus === 'connecting' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 text-accent animate-spin" />
                <span className="text-accent text-xs font-medium hidden sm:inline">
                  Подключение
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-error" />
                <span className="text-error text-xs font-medium hidden sm:inline">
                  Офлайн
                </span>
              </>
            )}
          </div>
        </div>

        {/* Правая часть: быстрые действия диджея */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchRoomData}
            title="Обновить список треков"
            aria-label="Обновить список треков"
            className="p-2.5 rounded-[var(--radius-control)] bg-paper-2 hover:bg-paper-3 text-muted hover:text-ink border border-rule transition-colors transition-transform cursor-pointer active:scale-[0.97]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsQrModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover active:scale-[0.98] text-accent-ink font-bold text-sm transition-colors transition-transform cursor-pointer"
          >
            <QrCode className="w-4 h-4 stroke-[2.25]" />
            <span className="hidden sm:inline">QR-код гостям</span>
            <span className="sm:hidden">QR</span>
          </button>
        </div>
      </header>

      {/* Основной экран стола заказов */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {/* Панель фильтров: Очередь / История / Поиск */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center bg-paper-2 p-1 rounded-card border border-rule self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'queue') playFaderClick();
                setActiveTab('queue');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'queue'
                  ? 'bg-accent text-accent-ink font-bold'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>Очередь</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-pill font-mono font-bold tabular-nums ${
                  activeTab === 'queue'
                    ? 'bg-paper text-accent'
                    : 'bg-paper-3 text-ink-2'
                }`}
              >
                {queueRequests.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'history') playFaderClick();
                setActiveTab('history');
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-[var(--radius-control)] text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-accent text-accent-ink font-bold'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>История</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-pill font-mono font-bold tabular-nums ${
                  activeTab === 'history'
                    ? 'bg-paper text-accent'
                    : 'bg-paper-3 text-ink-2'
                }`}
              >
                {historyRequests.length}
              </span>
            </button>
          </div>

          {/* Поиск */}
          {requests.length > 3 && (
            <div className="relative max-w-xs w-full">
              <input
                type="text"
                placeholder="Поиск по названию или имени"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-paper-2 border border-rule focus:border-accent rounded-[var(--radius-control)] px-3.5 py-2.5 pl-9 text-sm text-ink placeholder:text-muted transition-colors"
              />
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>

        {/* Список треков */}
        {displayedList.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 sm:p-14 rounded-card bg-paper-2 border border-rule text-center my-6">
            <Disc3 className="w-12 h-12 text-muted mb-4 animate-vinyl-spin" />

            <h3 className="text-xl font-bold text-ink mb-2">
              {activeTab === 'queue'
                ? searchQuery
                  ? 'Ничего не найдено по запросу'
                  : 'Очередь треков пуста'
                : 'История пока чиста'}
            </h3>
            <p className="text-sm text-muted max-w-sm mb-6 leading-relaxed">
              {activeTab === 'queue'
                ? 'Выведите QR-код на экран или назовите код комнаты в микрофон, чтобы гости могли заказать треки.'
                : 'Здесь будут сохраняться сыгранные и отклоненные треки вашей сессии.'}
            </p>

            {activeTab === 'queue' && !searchQuery && (
              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="flex items-center gap-2 px-5 py-3 rounded-[var(--radius-control)] bg-accent hover:bg-accent-hover text-accent-ink font-bold text-sm whitespace-nowrap active:scale-[0.98] transition-colors transition-transform cursor-pointer"
              >
                <QrCode className="w-4 h-4 stroke-[2.25]" />
                <span>Открыть QR-код для гостей</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {displayedList.map((req, idx) => (
              <RequestCard
                key={req.id}
                request={req}
                index={activeTab === 'queue' ? idx : undefined}
                onUpdateStatus={handleUpdateStatus}
                isNew={req.id === newestRequestId}
              />
            ))}
          </div>
        )}
      </main>

      {/* Модальное окно QR-кода */}
      <QrCodeModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        roomCode={room.code}
      />
    </div>
  );
};
