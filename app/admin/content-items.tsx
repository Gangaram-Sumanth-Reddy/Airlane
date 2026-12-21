"use client";
import { useState } from "react";
import type { ContentItem } from "@/lib/platform/content-options";
import s from "./operations.module.css";

export function ContentItems({
  initial,
  faq,
  onChange,
}: {
  initial: ContentItem[];
  faq: boolean;
  onChange: (items: ContentItem[]) => void;
}) {
  const [items, setItems] = useState(() =>
    initial.map((item) => ({ ...item, key: crypto.randomUUID() })),
  );
  const label = faq ? "question" : "section";
  function update(next: typeof items) {
    setItems(next);
    onChange(next.map(({ key, ...item }) => item));
  }
  function change(i: number, delta: Partial<ContentItem>) {
    update(items.map((item, n) => (n === i ? { ...item, ...delta } : item)));
  }
  function move(i: number, offset: number) {
    const next = items.slice();
    [next[i], next[i + offset]] = [next[i + offset], next[i]];
    update(next);
  }
  return (
    <fieldset className={s.workForm}>
      <legend>{faq ? "Frequently asked questions" : "Page sections"}</legend>
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(items.map(({ key, ...item }) => item))}
      />
      {items.map((item, i) => (
        <section key={item.key} className={s.panel}>
          <div className={s.workForm}>
            <label>
              {faq ? "Question" : "Section heading"}
              <input
                value={item.title}
                onChange={(e) => change(i, { title: e.target.value })}
                maxLength={180}
                required
              />
            </label>
            <label>
              {faq ? "Answer" : "Description"}
              <textarea
                value={item.body}
                onChange={(e) => change(i, { body: e.target.value })}
                maxLength={3000}
                required
              />
            </label>
            {faq ? (
              <label>
                Category
                <input
                  value={item.category}
                  onChange={(e) => change(i, { category: e.target.value })}
                />
              </label>
            ) : (
              <>
                <label>
                  Image URL
                  <input
                    value={item.image_url}
                    onChange={(e) => change(i, { image_url: e.target.value })}
                  />
                </label>
                <label>
                  Image description
                  <input
                    value={item.image_alt}
                    onChange={(e) => change(i, { image_alt: e.target.value })}
                  />
                </label>
              </>
            )}
            <label>
              Visibility
              <select
                value={item.visible ? "Published" : "Hidden"}
                onChange={(e) =>
                  change(i, { visible: e.target.value === "Published" })
                }
              >
                <option>Published</option>
                <option>Hidden</option>
              </select>
            </label>
            <div className={s.formActions}>
              <button type="button" disabled={!i} onClick={() => move(i, -1)}>
                Move up
              </button>
              <button
                type="button"
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              >
                Move down
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm("Remove this " + label + " from the editor?"))
                    update(items.filter((_, n) => n !== i));
                }}
              >
                Remove
              </button>
            </div>
          </div>
        </section>
      ))}
      <button
        className={s.quietButton}
        type="button"
        disabled={items.length >= 30}
        onClick={() =>
          update([
            ...items,
            {
              key: crypto.randomUUID(),
              title: "",
              body: "",
              category: "",
              image_url: "",
              image_alt: "",
              visible: true,
            },
          ])
        }
      >
        Add {label}
      </button>
    </fieldset>
  );
}
