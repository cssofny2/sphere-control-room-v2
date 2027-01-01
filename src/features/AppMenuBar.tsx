import React, { useEffect, useRef, useState } from 'react';
import './menubar.css';

// Classic desktop menu bar (File / Edit / Run / Control / Window / Help) for the lab shell.
// The shell builds the menu model from the same handlers its header buttons, nav rows and
// panels already use, so every entry is a second path to a real feature — nothing here
// invents behaviour. Interaction follows the desktop pattern: click to open, hover to
// switch while a menu is open, Alt+underlined-letter opens a menu, arrow keys move,
// Enter/Space activates, Esc closes and returns focus to the menu button.

export interface MenuAction {
  kind: 'item';
  label: string;
  /** Right-aligned hint, e.g. an existing keyboard shortcut. Display only. */
  hint?: string;
  /** When set, the item renders as a checkable menu entry with a tick gutter. */
  check?: 'checkbox' | 'radio';
  checked?: boolean;
  disabled?: boolean;
  run: () => void;
}
export type MenuItemModel =
  | MenuAction
  | { kind: 'separator' }
  | { kind: 'heading'; label: string };

export interface MenuModel {
  id: string;
  label: string;
  /** Lowercase letter activated by Alt+<letter>; also underlined in the label. */
  accel: string;
  items: MenuItemModel[];
}

const labelWithAccel = (label: string, accel: string) => {
  const i = label.toLowerCase().indexOf(accel);
  if (i < 0) return label;
  return (
    <>
      {label.slice(0, i)}
      <span className="mb-accel">{label[i]}</span>
      {label.slice(i + 1)}
    </>
  );
};

export default function AppMenuBar({ menus }: { menus: MenuModel[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const itemButtons = () =>
    Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>('.mb-item:not([disabled])') ?? []);
  const focusItem = (idx: number) => {
    requestAnimationFrame(() => {
      const items = itemButtons();
      if (items.length) items[Math.max(0, Math.min(idx, items.length - 1))]?.focus();
    });
  };

  // Click-away closes the open menu (same pattern as the header tools panel).
  useEffect(() => {
    if (open === null) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open ]);

  // Alt+<letter> opens the matching menu and puts focus on its first item.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const i = menus.findIndex(m => m.accel === e.key.toLowerCase());
      if (i < 0) return;
      e.preventDefault();
      setOpen(i);
      focusItem(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menus]);

  const activate = (menuIdx: number, item: MenuAction) => {
    setOpen(null);
    btnRefs.current[menuIdx]?.focus();
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = itemButtons();
    const activeEl = document.activeElement as HTMLElement | null;
    const itemIdx = items.indexOf(activeEl as HTMLButtonElement);
    const btnIdx = btnRefs.current.indexOf(activeEl as HTMLButtonElement);
    switch (e.key) {
      case 'Escape':
        if (open !== null) {
          e.preventDefault();
          e.stopPropagation();
          const i = open;
          setOpen(null);
          btnRefs.current[i]?.focus();
        }
        break;
      case 'ArrowDown':
        e.preventDefault();
        if (open === null && btnIdx >= 0) { setOpen(btnIdx); focusItem(0); }
        else if (itemIdx >= 0) items[(itemIdx + 1) % items.length]?.focus();
        else if (open !== null) focusItem(0);
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (open === null && btnIdx >= 0) { setOpen(btnIdx); focusItem(items.length - 1); }
        else if (itemIdx >= 0) items[(itemIdx - 1 + items.length) % items.length]?.focus();
        else if (open !== null) focusItem(items.length - 1);
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        if (open === null && btnIdx < 0) break;
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const cur = open ?? btnIdx;
        const next = (cur + dir + menus.length) % menus.length;
        if (open !== null) { setOpen(next); focusItem(0); }
        else btnRefs.current[next]?.focus();
        break;
      }
      case 'Home':
        if (open !== null && items.length) { e.preventDefault(); items[0]?.focus(); }
        break;
      case 'End':
        if (open !== null && items.length) { e.preventDefault(); items[items.length - 1]?.focus(); }
        break;
      case 'Tab':
        if (open !== null) setOpen(null);
        break;
      default: {
        // First-letter jump within the open menu (focus only; Enter activates).
        if (open !== null && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const k = e.key.toLowerCase();
          const matches = items.filter(b => (b.dataset.label || '').toLowerCase().startsWith(k));
          if (matches.length) {
            e.preventDefault();
            const at = matches.indexOf(activeEl as HTMLButtonElement);
            matches[(at + 1) % matches.length]?.focus();
          }
        }
        break;
      }
    }
  };

  return (
    <div className="app-menubar" role="menubar" aria-label="Application menu" ref={rootRef} onKeyDown={onKeyDown}>
      {menus.map((menu, i) => (
        <div key={menu.id} className="mb-menu">
          <button
            type="button"
            className={`mb-button ${open === i ? 'is-open' : ''}`}
            ref={el => { btnRefs.current[i] = el; }}
            aria-haspopup="menu"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
            onMouseEnter={() => {
              if (open !== null && open !== i) {
                const hadItemFocus = rootRef.current?.contains(document.activeElement) &&
                  (document.activeElement as HTMLElement)?.classList.contains('mb-item');
                setOpen(i);
                if (hadItemFocus) btnRefs.current[i]?.focus();
              }
            }}
          >
            {labelWithAccel(menu.label, menu.accel)}
          </button>
          {open === i && (
            <div className="mb-dropdown" role="menu" aria-label={menu.label}>
              {menu.items.map((item, j) => {
                if (item.kind === 'separator') return <div key={j} className="mb-sep" role="separator" />;
                if (item.kind === 'heading') return <div key={j} className="mb-heading" role="presentation">{item.label}</div>;
                const role = item.check === 'radio' ? 'menuitemradio' : item.check === 'checkbox' ? 'menuitemcheckbox' : 'menuitem';
                return (
                  <button
                    key={j}
                    type="button"
                    className="mb-item"
                    role={role}
                    aria-checked={item.check ? !!item.checked : undefined}
                    data-label={item.label}
                    disabled={item.disabled}
                    onClick={() => activate(i, item)}
                  >
                    <span className="mb-check" aria-hidden="true">{item.checked ? '✓' : ''}</span>
                    <span className="mb-item-label">{item.label}</span>
                    {item.hint && <span className="mb-hint">{item.hint}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
