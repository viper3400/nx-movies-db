"use client";

import { useState, type ReactNode } from "react";

export interface AdministrationSidebarItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface AdministrationSidebarProps {
  items: AdministrationSidebarItem[];
  ariaLabel: string;
  defaultSelectedId?: string;
}

export function AdministrationSidebar({
  items,
  ariaLabel,
  defaultSelectedId,
}: AdministrationSidebarProps) {
  const [selectedId, setSelectedId] = useState(
    defaultSelectedId ?? items[0]?.id,
  );
  const selectedItem = items.find((item) => item.id === selectedId) ?? items[0];

  return (
    <div className="flex min-h-[24rem] w-full flex-col sm:flex-row">
      <aside className="w-full shrink-0 border-border pb-3 sm:w-44 sm:border-r sm:pb-0 sm:pr-3">
        <nav aria-label={ariaLabel} className="sm:sticky sm:top-20">
          <ul className="flex gap-1 overflow-x-auto sm:flex-col">
            {items.map((item) => {
              const isSelected = item.id === selectedItem?.id;
              return (
                <li className="shrink-0 sm:w-full" key={item.id}>
                  <button
                    className={`min-h-9 w-full rounded-md border-l-2 px-3 py-2 text-left text-sm font-medium transition-colors ${
                      isSelected
                        ? "border-accent bg-default-100 text-foreground"
                        : "border-transparent text-muted hover:bg-default-100 hover:text-foreground"
                    }`}
                    aria-current={isSelected ? "page" : undefined}
                    data-testid={`administration-sidebar-item-${item.id}`}
                    onClick={() => setSelectedId(item.id)}
                    type="button"
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      <section aria-label={selectedItem?.label} className="min-w-0 flex-1 sm:pl-6">
        {selectedItem?.content}
      </section>
    </div>
  );
}
