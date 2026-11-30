import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Check, ExternalLink } from 'lucide-react';

interface QrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  isOpen,
  onClose,
  roomCode,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, '');
  const guestUrl = `${window.location.origin}${baseUrl}/room/${roomCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(guestUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-paper/90"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-card bg-paper-2 border border-rule p-6 sm:p-7 text-center flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Кнопка закрытия */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть модальное окно"
          className="absolute top-4 right-4 p-2 text-muted hover:text-ink rounded-[var(--radius-control)] hover:bg-paper-3 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 id="qr-modal-title" className="text-2xl font-extrabold text-ink tracking-tight mb-1.5 mt-1">
          Заказ треков у DJ
        </h3>
        <p className="text-sm text-muted mb-6 max-w-xs">
          Наведите камеру смартфона на QR-код, чтобы открыть страницу заказа
        </p>

        {/* QR Code Container с четким контрастом */}
        <div className="bg-ink p-4 rounded-lg mb-5 flex items-center justify-center">
          <QRCodeSVG
            value={guestUrl}
            size={220}
            level="Q"
            marginSize={1}
          />
        </div>

        {/* Номер комнаты */}
        <div className="w-full border-t border-b border-rule py-3.5 mb-4">
          <div className="text-xs text-muted font-medium mb-0.5">
            Код комнаты для ручного ввода
          </div>
          <div className="text-4xl font-extrabold tracking-widest text-accent select-all font-mono tabular-nums">
            {roomCode}
          </div>
        </div>

        {/* Ссылка и кнопка копирования */}
        <div className="w-full flex items-center gap-2 bg-paper-3 rounded-[var(--radius-control)] p-2 text-xs text-ink-2 mb-4 border border-rule">
          <span className="truncate flex-1 text-left font-mono pl-1.5 text-xs text-muted">
            {guestUrl}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover active:scale-[0.98] text-accent-ink rounded-lg font-bold text-xs transition-colors transition-transform cursor-pointer shrink-0"
            title="Скопировать ссылку"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Готово</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Копия</span>
              </>
            )}
          </button>
        </div>

        <a
          href={guestUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-accent transition-colors"
        >
          <span>Открыть стол заказов в новой вкладке</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};
