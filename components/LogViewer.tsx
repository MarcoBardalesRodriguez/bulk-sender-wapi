
import React, { useRef, useEffect } from 'react';

interface LogViewerProps {
  logs: string[];
}

export const LogViewer: React.FC<LogViewerProps> = ({ logs }) => {
  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = 0;
    }
  }, [logs]);

  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg h-full flex flex-col">
        <h2 className="text-2xl font-bold text-white mb-4">Logs</h2>
        <div ref={logContainerRef} className="flex-grow bg-black rounded-md p-4 overflow-y-auto font-mono text-sm text-gray-300 h-96">
            {logs.length === 0 ? (
                <p className="text-gray-500">Los logs de la campaña aparecerán aquí...</p>
            ) : (
                logs.map((log, index) => (
                    <p key={index} className="whitespace-pre-wrap">{log}</p>
                ))
            )}
        </div>
    </div>
  );
};
