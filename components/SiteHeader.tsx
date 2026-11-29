"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, CircuitBoard, Cpu, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SiteHeaderProps {
  title: string;
  subtitle?: string;
  /** Page-specific controls shown on the right, before the shared menu. */
  actions?: React.ReactNode;
}

const NAV = [
  { href: '/', label: 'Console', icon: Terminal },
  { href: '/playground', label: 'Playground', icon: CircuitBoard },
  { href: '/docs', label: 'Docs', icon: BookOpen },
];

/** Sticky header shared by every page: brand, section tabs, page actions. */
export default function SiteHeader({ title, subtitle, actions }: SiteHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-1 items-center gap-3 min-w-0 sm:flex-none">
            <Cpu className="w-7 h-7 sm:w-8 sm:h-8 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">{title}</h1>
              {subtitle && <p className="text-sm text-muted-foreground truncate">{subtitle}</p>}
            </div>
          </div>

          <nav
            aria-label="Sections"
            className="order-last flex w-full items-center gap-1 sm:order-none sm:w-auto"
          >
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">{actions}</div>
        </div>
      </div>
    </header>
  );
}
