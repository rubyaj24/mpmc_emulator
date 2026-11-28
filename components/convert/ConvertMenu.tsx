"use client";

import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface ConvertMenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Draw a separator above this item. */
  separated?: boolean;
}

/** "Convert" button shared by the Console and the Playground. */
export default function ConvertMenu({ items }: { items: ConvertMenuItem[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" aria-label="Convert between code and circuit">
          <ArrowLeftRight className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Convert</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          8051 bit code ⇄ logic gates
        </DropdownMenuLabel>
        {items.map((item) => (
          <React.Fragment key={item.label}>
            {item.separated && <DropdownMenuSeparator />}
            <DropdownMenuItem disabled={item.disabled} onSelect={item.onSelect}>
              {item.label}
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
