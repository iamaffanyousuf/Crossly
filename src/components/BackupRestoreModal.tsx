import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { PuzzleProgress } from '../types/crossword';
import {
  VaultHealthStatus,
  exportVaultBackupCode,
  exportVaultSnapshot,
  getVaultHealthStatus,
  importVaultBackup,
  requestVaultPersistence,
} from '../utils/storage';

interface BackupRestoreModalProps {
  open: boolean;
  onClose: () => void;
  allProgress: Record<string, PuzzleProgress>;
  onBackupImported: () => void;
  onResetAllProgress: () => Promise<void> | void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  open,
  onClose,
  allProgress,
  onBackupImported,
  onResetAllProgress,
}) => {
  const [health, setHealth] = useState<VaultHealthStatus | null>(null);
  const [pasteCode, setPasteCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setFeedback(null);
    setConfirmResetAll(false);
    setCopied(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getVaultHealthStatus().then((status) => {
      if (active) setHealth(status);
    });
    return () => {
      active = false;
    };
  }, [open, allProgress]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const stats = useMemo(() => {
    let solved = 0;
    let active = 0;
    for (const p of Object.values(allProgress)) {
      if (p.completed) solved++;
      else if (Object.keys(p.cells).length > 0) active++;
    }
    return { solved, active };
  }, [allProgress]);

  if (!open) return null;

  const handleLockPersistence = async () => {
    setBusy(true);
    try {
      const granted = await requestVaultPersistence();
      const status = await getVaultHealthStatus();
      setHealth(status);
      if (granted) {
        setFeedback({
          type: 'success',
          text: 'Browser persistent storage enabled. Your progress is protected against automatic cleanup.',
        });
      } else {
        setFeedback({
          type: 'success',
          text: 'Multi-vault local protection is active. Keep a backup file if you ever uninstall the app.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBackup = () => {
    const snapshot = exportVaultSnapshot();
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crossly-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({
      type: 'success',
      text: `Backup file downloaded (${stats.solved} solved, ${stats.active} in progress).`,
    });
  };

  const handleCopyCode = async () => {
    const code = exportVaultBackupCode();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      setFeedback({
        type: 'success',
        text: 'Backup code copied to clipboard. Save it anywhere safe.',
      });
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      setFeedback({
        type: 'success',
        text: 'Backup code copied to clipboard.',
      });
    }
  };

  const handleRestoreText = async (raw: string) => {
    if (!raw.trim()) {
      setFeedback({ type: 'error', text: 'Paste a backup code or select a backup .json file first.' });
      return;
    }
    setBusy(true);
    try {
      const res = await importVaultBackup(raw, 'merge');
      if (res.ok === false) {
        setFeedback({ type: 'error', text: res.error });
        return;
      }
      setPasteCode('');
      onBackupImported();
      const totalSolved = Object.values(res.snapshot.progress).filter((p) => p.completed).length;
      setFeedback({
        type: 'success',
        text:
          res.importedPuzzles > 0
            ? `Loaded ${res.importedPuzzles} puzzle${res.importedPuzzles === 1 ? '' : 's'} across ${res.importedCategories} categor${res.importedCategories === 1 ? 'y' : 'ies'} (${totalSolved} solved total). Unlisted categories remain untouched.`
            : 'Backup loaded (0 saved puzzles in this backup). Your current progress is preserved.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await handleRestoreText(text);
    } catch {
      setFeedback({ type: 'error', text: 'Could not read the selected backup file.' });
    }
  };

  const activeEngineCount = health
    ? [
        health.engines.localStorage,
        health.engines.indexedDB,
        health.engines.opfs,
        health.engines.cacheStorage,
      ].filter(Boolean).length
    : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Progress Vault and Backup"
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-4 sm:p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                Progress Vault & Backup
              </h2>
              <p className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {stats.solved} solved · {stats.active} in progress
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
            aria-label="Close backup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Durable Vault Status */}
        <div
          className="rounded-xl border p-3.5 space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span>Automatic Update Protection</span>
            <span style={{ color: 'var(--success)' }}>
              {activeEngineCount} Vault{activeEngineCount === 1 ? '' : 's'} Active
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Progress is automatically mirrored across local browser vaults so app updates never wipe your puzzles.
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {health?.persisted === true
                ? 'Browser persistent lock: Enabled'
                : 'Browser persistent lock: Standard'}
            </span>
            {health?.persisted !== true && (
              <button
                type="button"
                disabled={busy}
                onClick={handleLockPersistence}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                <Lock className="w-3 h-3" />
                Lock Storage
              </button>
            )}
          </div>
        </div>

        {/* Export Backup */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Portable Backup (Survives Reinstall & Device Switch)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 min-h-[42px] text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Save File
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 min-h-[42px] text-xs font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--success)' }} />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  Copy Code
                </>
              )}
            </button>
          </div>
        </div>

        {/* Restore Backup */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Restore Progress
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-3 min-h-[42px] text-xs font-semibold cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload className="w-3.5 h-3.5" />
            Import Backup File (.json)
          </button>

          <div className="space-y-1.5 pt-1">
            <textarea
              value={pasteCode}
              onChange={(e) => setPasteCode(e.target.value)}
              placeholder="Or paste a CROSSLY1:... backup code here"
              rows={2}
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none focus-visible:ring-2 resize-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {pasteCode.trim().length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRestoreText(pasteCode)}
                className="w-full rounded-xl px-3 min-h-[40px] text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                Restore & Merge Progress
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className="rounded-xl border px-3 py-2.5 text-xs leading-snug"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: feedback.type === 'error' ? 'var(--danger)' : 'var(--success)',
              color: feedback.type === 'error' ? 'var(--danger)' : 'var(--text-primary)',
            }}
          >
            {feedback.text}
          </div>
        )}

        {/* Explicit User Reset Section */}
        {(stats.solved > 0 || stats.active > 0) && (
          <div
            className="pt-2 border-t space-y-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                style={{ color: 'var(--danger)' }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset all saved progress…
              </button>
            ) : (
              <div
                className="rounded-xl border p-3 space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--danger)',
                }}
              >
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  This permanently erases all solved and in-progress puzzles across every local vault.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await onResetAllProgress();
                        setConfirmResetAll(false);
                        setFeedback({
                          type: 'success',
                          text: 'All puzzle progress has been reset.',
                        });
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: 'var(--danger)' }}
                  >
                    Confirm Reset All
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
