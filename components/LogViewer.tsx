"use client";
import React, {
  useRef,
  useEffect,
  useState,
  useImperativeHandle,
  forwardRef,
} from "react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface LogViewerProps {
  logs: Logger[];
}

// Define el tipo Logger para una mejor claridad y seguridad de tipos.
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

// Define el handle que será expuesto por el ref.
export interface LogViewerHandle {
  addLog: (log: Logger) => void;
}

// Helper function to get Tailwind CSS classes based on log type
const getLogItemClasses = (codeColor: Logger["codeColor"]) => {
  switch (codeColor) {
    case "green":
      return "border-l-green-500 bg-green-900 text-green-200";
    case "red":
      return "border-l-red-500 bg-red-900 text-red-200";
    case "yellow":
      return "border-l-yellow-500 bg-yellow-900 text-yellow-200";
    case "info":
    default: // Default style for general information logs
      return "border-l-blue-500 bg-blue-900 text-blue-200";
  }
};

// Componente para renderizar un solo item de log.
// Usamos React.memo para evitar re-renderizados innecesarios de logs que ya están en la lista.
const RenderLogItem = React.memo(({ log }: { log: Logger }) => {
  return (
    <div
      className={`flex items-center p-2 my-1 rounded-md border-l-4 ${getLogItemClasses(
        log.codeColor
      )}`}
    >
      <span className="font-mono text-xs">{log.message}</span>
    </div>
  );
});

const MAX_LOGS = 200; // Límite de logs a mantener en memoria para controlar el consumo.

export const LogViewer = forwardRef<LogViewerHandle, LogViewerProps>(
  ({ logs: initialLogs = [] }, ref) => {
    const [localLogs, setLocalLogs] = useState<Logger[]>([]);
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    // Carga los logs iniciales solo una vez
    useEffect(() => {
      setLocalLogs(initialLogs.slice(0, MAX_LOGS));
    }, [initialLogs]);

    // Expone la función `addLog` al componente padre a través del ref.
    useImperativeHandle(ref, () => ({
      addLog: (log: Logger) => {
        setLocalLogs((prevLogs) => {
          const newLogs = [log, ...prevLogs];
          // Mantenemos la lista de logs acotada para no consumir demasiada memoria.
          if (newLogs.length > MAX_LOGS) {
            return newLogs.slice(0, MAX_LOGS);
          }
          return newLogs;
        });
      },
    }));

    return (
      <ScrollArea
        className="h-full w-full flex-grow bg-black rounded-md p-4 font-mono text-xs"
        ref={scrollAreaRef}
      >
        {localLogs.length === 0 ? (
          <p className="text-gray-500">
            Los logs de la campaña aparecerán aquí...
          </p>
        ) : (
          localLogs.map((log, index) => <RenderLogItem key={index} log={log} />)
        )}
      </ScrollArea>
    );
  }
);
