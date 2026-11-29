"use client";

import React from 'react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { Sun, Moon, FileText } from 'lucide-react';
import { useMarkdownTheme } from '@/components/ThemeProviderWrapper';

export default function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { markdown, setMarkdown } = useMarkdownTheme();

  const isDark = (theme === 'dark') || (resolvedTheme === 'dark');

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="flex items-center"
      >
        {isDark ? <Sun className="w-4 h-4 mr-2" /> : <Moon className="w-4 h-4 mr-2" />}
        <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
      </Button>
      <Button
        size="sm"
        variant={markdown ? 'default' : 'outline'}
        onClick={() => setMarkdown(!markdown)}
        aria-pressed={markdown}
        title={markdown ? 'Turn off Markdown style' : 'Turn on Markdown style'}
        className="flex items-center"
      >
        <FileText className="w-4 h-4 mr-2" />
        <span className="hidden sm:inline">Markdown</span>
      </Button>
    </div>
  );
}
