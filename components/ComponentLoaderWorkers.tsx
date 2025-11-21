"use client";

import { useState } from "react";
import { db, resetWorkersTable } from "@/db";
import { useLiveQuery } from "dexie-react-hooks";
import { Worker } from "@/types";
import { getWorkersFromCSV } from "@/services/csvReaderService";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

// Define specific color types for better type safety and clarity
interface Logger {
  codeColor: "green" | "red" | "yellow" | "info";
  message: string;
}

interface LoaderWorkersProps {
  logViewerRef: React.RefObject<LogViewerHandle>;
}

export function LoaderWorkers({ logViewerRef }: LoaderWorkersProps) {
  const workers = useLiveQuery(() => db.workers.toArray()) || [];

  async function addWorker(worker: Worker) {
    const { instancia, key, server, entrenamiento, activo, status } = worker;
    try {
      const identifier = await db.workers.add({
        instancia,
        key,
        server,
        entrenamiento,
        activo,
        status,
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

      <Table>
        <TableCaption>Workers from DB</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Activo</TableHead>
            <TableHead>Instancia</TableHead>
            <TableHead>Key</TableHead>
            <TableHead>Server</TableHead>
            <TableHead>Entrenamiento</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workers.map((worker) => (
            <TableRow key={worker.instancia}>
              <TableCell>{worker.activo ? "Sí" : "No"}</TableCell>
              <TableCell className="font-medium">{worker.instancia}</TableCell>
              <TableCell>{worker.key}</TableCell>
              <TableCell>{worker.server}</TableCell>
              <TableCell>{worker.entrenamiento ? "Sí" : "No"}</TableCell>
              <TableCell>{worker.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}