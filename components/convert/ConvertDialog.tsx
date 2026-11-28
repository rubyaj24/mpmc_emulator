"use client";

import React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { ConvertIssue } from '@/lib/convert/types';

export interface ConvertPreview {
  title: string;
  description: string;
  errors: ConvertIssue[];
  notes: string[];
  /** Shown when there are no errors. */
  preview?: React.ReactNode;
  confirmLabel: string;
  onConfirm?: () => void;
}

interface ConvertDialogProps {
  preview: ConvertPreview | null;
  onClose: () => void;
}

/** Shows a conversion result and asks before anything is replaced. */
export default function ConvertDialog({ preview, onClose }: ConvertDialogProps) {
  const failed = !!preview && preview.errors.length > 0;

  return (
    <AlertDialog open={!!preview} onOpenChange={(open) => !open && onClose()}>
      {preview && (
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{preview.title}</AlertDialogTitle>
            <AlertDialogDescription>{preview.description}</AlertDialogDescription>
          </AlertDialogHeader>

          {failed && (
            <div className="rounded-md border border-destructive/50 p-3 text-sm">
              <div className="mb-1 font-semibold text-destructive">Cannot convert</div>
              <ul className="list-disc space-y-1 pl-5">
                {preview.errors.map((e, i) => (
                  <li key={i}>
                    {e.line !== undefined && <span className="font-mono">Line {e.line}: </span>}
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!failed && preview.preview && (
            <div className="max-h-72 overflow-auto rounded-md border bg-muted/30 p-3 text-sm">
              {preview.preview}
            </div>
          )}

          {preview.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {preview.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>{failed ? 'Close' : 'Cancel'}</AlertDialogCancel>
            {!failed && preview.onConfirm && (
              <AlertDialogAction
                onClick={() => {
                  preview.onConfirm?.();
                  onClose();
                }}
              >
                {preview.confirmLabel}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
