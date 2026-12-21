"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

type Props = {
  label: string;
  icon: ReactNode;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
};

export function PreferenceSelect({ label, icon, value, options, onChange }: Props) {
  const id = useId();
  const row = useRef<HTMLDivElement>(null);
  const search = useRef({ text: "", time: 0 });
  const [active, setActive] = useState<number | null>(null);
  const [openAbove, setOpenAbove] = useState(false);
  const open = active !== null;

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!row.current?.contains(event.target as Node)) setActive(null);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => {
    if (active !== null) document.getElementById(id + "-" + active)?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  function openList(index = Math.max(0, options.indexOf(value))) {
    const bounds = row.current!.getBoundingClientRect();
    const below = window.innerHeight - bounds.bottom;
    setOpenAbove(below < Math.min(options.length * 40 + 10, 240) && bounds.top > below);
    setActive(index);
  }

  function choose(index: number) {
    onChange(options[index]);
    setActive(null);
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        if (active === null) openList();
        else setActive(Math.max(0, Math.min(last, active + (event.key === "ArrowDown" ? 1 : -1))));
        break;
      case "Home": openList(0); break;
      case "End": openList(last); break;
      case "Enter":
      case " ":
        if (active === null) openList();
        else choose(active);
        break;
      case "Escape":
        if (!open) return;
        setActive(null);
        break;
      case "Tab":
        if (active !== null) choose(active);
        return;
      default: {
        if (event.key.length !== 1) return;
        const now = Date.now();
        const key = event.key.toLowerCase();
        const prefix = (now - search.current.time < 650 ? search.current.text : "") + key;
        const index = options.findIndex(option => option.toLowerCase().startsWith(prefix));
        search.current = { text: prefix, time: now };
        if (index !== -1) openList(index);
      }
    }
    event.preventDefault();
  }

  return <div className="preference-picker" ref={row}>
    <button type="button" role="combobox" className="preference-row preference-select"
      aria-labelledby={id + "-label"} aria-expanded={open} aria-controls={id}
      aria-activedescendant={open ? id + "-" + active : undefined}
      onKeyDown={handleKey} onBlur={() => setActive(null)}
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true });
        if (open) setActive(null);
        else openList();
      }}>
      {icon}
      <span id={id + "-label"}>{label}</span>
      <span className="preference-value">{value}<ChevronDown size={16} aria-hidden="true"/></span>
    </button>
    <ul id={id} role="listbox" aria-labelledby={id + "-label"} hidden={!open}
      className="preference-options" data-above={openAbove} onMouseDown={event => event.preventDefault()}>
      {options.map((option, index) => <li key={option} id={id + "-" + index}
        role="option" aria-selected={option === value} data-active={index === active}
        onClick={() => choose(index)}>
        <span>{option}</span>{option === value && <Check size={15} aria-hidden="true"/>}
      </li>)}
    </ul>
  </div>;
}
