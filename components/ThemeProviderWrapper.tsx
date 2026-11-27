"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ThemeProvider } from 'next-themes';

const STORAGE_KEY = 'markdown-theme';

type MarkdownThemeContext = { markdown: boolean; setMarkdown: (value: boolean) => void };

const MarkdownContext = createContext<MarkdownThemeContext>({ markdown: false, setMarkdown: () => {} });

export const useMarkdownTheme = () => useContext(MarkdownContext);

// Runs before hydration so the saved Markdown theme does not flash.
export const markdownThemeScript = `try{if(localStorage.getItem('${STORAGE_KEY}')==='1')document.documentElement.classList.add('markdown')}catch(e){}`;

export default function ThemeProviderWrapper({ children }: { children: React.ReactNode }) {
  const [markdown, setMarkdownState] = useState(false);

  useEffect(() => {
    setMarkdownState(localStorage.getItem(STORAGE_KEY) === '1');
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('markdown', markdown);
  }, [markdown]);

  const setMarkdown = useCallback((value: boolean) => {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
    setMarkdownState(value);
  }, []);

  return (
    <ThemeProvider attribute="class" defaultTheme="system">
      <MarkdownContext.Provider value={{ markdown, setMarkdown }}>{children}</MarkdownContext.Provider>
    </ThemeProvider>
  );
}
