import React, { forwardRef } from 'react';
import { LogViewer, LogViewerHandle } from '@/components/LogViewer';

// Usamos forwardRef para recibir la ref desde App.tsx y pasarla a LogViewer.
export const LoaderLogs = forwardRef<LogViewerHandle>((props, ref) => {
  return (
    <LogViewer ref={ref} logs={[]} />
  );
});