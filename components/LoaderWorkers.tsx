"use client";

import { useState } from "react";
import { db, resetWorkersTable } from "@/db";
import { Worker } from "@/types";
import { getWorkersFromCSV } from "@/services/csvReaderService";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

// Helper function to get Tailwind CSS classes based on log type
const getLogItemClasses = (codeColor: Logger['codeColor']) => {
  switch (codeColor) {
    case 'green':
      return 'border-l-green-500 bg-green-900 text-green-200';
    case 'red':
      return 'border-l-red-500 bg-red-900 text-red-200';
    case 'yellow':
      return 'border-l-yellow-500 bg-yellow-900 text-yellow-200';
    case 'info':
    default: // Default style for general information logs
      return 'border-l-blue-500 bg-blue-900 text-blue-200';
  }
}
export function LoaderWorkers() {
  const [localLoger, setLocalLogger] = useState<Logger[]>([]);

  async function addWorker(worker: Worker) {
    const { instancia, key, server, entrenamiento, activo } = worker;
    try {
      const identifier = await db.workers.add({
        instancia,
        key,
        server,
        entrenamiento,
        activo,
      });

      // logger info with identifier
      setLocalLogger((prev) => [
        { codeColor: "info", message: `Worker added with id ${identifier}` },
        ...prev,
      ]);
      return identifier;
    } catch (error) {
      setLocalLogger((prev) => [
        {
          codeColor: "red",
          message: `Failed to add worker: ${worker.instancia}, error: ${error}`,
        },
        ...prev,
      ]);
      throw error;
    }
  }

  async function getWorkers() {
    const allWorkers: Worker[] = await getWorkersFromCSV(
      "/data-files/workers.csv"
    );
    for (const worker of allWorkers) {
      try {
        const existing = await db.workers.get(worker.instancia);
        if (existing) {
          setLocalLogger((prev) => [
            {
              codeColor: "yellow", // Already exists is a warning
              message: `Worker with instancia ${worker.instancia} already exists. Skipping.`,
            },
            ...prev,
          ]);
          continue; // Skip to the next worker
        }
        await addWorker(worker);
      } catch (error) {
        setLocalLogger((prev) => [
          {
            codeColor: "red",
            message: `Failed to process worker: ${worker.instancia}, error: ${error}`,
          },
          ...prev,
        ]);
        continue; // Skip to the next worker
      }
    }
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <h3 className="font-semibold">Carga de Trabajadores</h3>
      <Button variant="outline" onClick={getWorkers}>
        Load Workers
      </Button>
      <Button onClick={resetWorkersTable}>
        Reset Workers
      </Button>
      {/* Applied dark background and adjusted padding for better log readability */}
      <ScrollArea className="h-full w-full rounded-md border bg-gray-100 p-4">
        {localLoger.map((log, index) => (
          // Applied dynamic styling based on log type for better visual distinction
          <div key={index} className={`flex items-center p-2 my-1 rounded-md border-l-4 ${getLogItemClasses(log.codeColor)}`}>
            {/* Used font-mono and text-sm for a log-like appearance */}
            <span className="font-mono text-xs">{log.message}</span>
          </div>
        ))}
        <br />
        <br />
        <br />
        <br />
        <br />
        <br />
      </ScrollArea>
    </div>
  );
}