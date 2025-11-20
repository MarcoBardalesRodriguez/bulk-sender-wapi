"use client";

import { useState } from "react";
import { db, resetWorkersTable } from "@/db";
import { Worker } from "@/types";
import { getWorkersFromCSV } from "@/services/csvReaderService";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

interface LoaderWorkersProps {
  logViewerRef: React.RefObject<LogViewerHandle>;
}

export function LoaderWorkers({ logViewerRef }: LoaderWorkersProps) {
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

      logViewerRef.current?.addLog({
        codeColor: "info",
        message: `Worker added with id ${identifier}`,
      });
      return identifier;
    } catch (error) {
      logViewerRef.current?.addLog({
          codeColor: "red",
          message: `Failed to add worker: ${worker.instancia}, error: ${error}`,
      });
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
          logViewerRef.current?.addLog({
            codeColor: "yellow", // Already exists is a warning
            message: `Worker with instancia ${worker.instancia} already exists. Skipping.`,
          });
          continue; // Skip to the next worker
        }
        await addWorker(worker);
      } catch (error) {
        logViewerRef.current?.addLog({
          codeColor: "red",
          message: `Failed to process worker: ${worker.instancia}, error: ${error}`,
        });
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