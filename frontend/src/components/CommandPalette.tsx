import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export interface Command { id: string; group: string; label: string; icon?: ReactNode; run: () => void }

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? commands.filter((c) => c.label.toLowerCase().includes(t)) : commands;
  }, [q, commands]);
  useEffect(() => setIdx(0), [q]);

  const run = (c?: Command) => { if (!c) return; onClose(); c.run(); };

  let lastGroup = '';
  return (
    <div className="palette" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette-box">
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Type a command or page…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(list.length - 1, i + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
            else if (e.key === 'Enter') run(list[idx]);
          }}
        />
        <div className="palette-list">
          {list.length === 0 && <div className="palette-item subtle">No matches</div>}
          {list.map((c, i) => {
            const header = c.group !== lastGroup ? <div className="palette-group">{c.group}</div> : null;
            lastGroup = c.group;
            return (
              <div key={c.id}>
                {header}
                <div className={`palette-item ${i === idx ? 'on' : ''}`} onMouseEnter={() => setIdx(i)} onClick={() => run(c)}>
                  {c.icon}{c.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
