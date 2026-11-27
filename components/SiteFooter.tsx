import React from 'react';

/** Footer shared by every page. Extra lines go in `children`. */
export default function SiteFooter({ children }: { children?: React.ReactNode }) {
  return (
    <footer className="border-t py-6">
      <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
        <p>Web-based Microprocessor Simulator</p>
        {children}
      </div>
    </footer>
  );
}
