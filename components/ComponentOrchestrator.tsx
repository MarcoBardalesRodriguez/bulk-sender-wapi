"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  Contact,
  ContactStatus,
  ProcessMode,
  ProcessStats,
  ProcessStatus,
  Worker,
  WorkerStatus,
  JSONProcessConfig,
} from "@/types";
import { db } from "@/db";
import { validateContact, sendPayload } from "@/services/evolutionApiService";
import { getConfigFromJSON } from "@/services/jsonReaderService";
import { readCSV } from "@/utils/csvReader";
import { getWorkersFromCSV } from "@/services/csvReaderService";
import { useLiveQuery, } from "dexie-react-hooks";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "./ui/button";
import { ScrollArea } from "@radix-ui/react-scroll-area";

interface LoaderContactsProps {
  logViewerRef: React.RefObject<LogViewerHandle>;
}

const getStatusColor = (status: string): string => {
  switch (status) {
    case "pendiente":
      return "gray";
    case "enviando":
      return "blue";
    case "enviado":
      return "green";
    case "fallo_envio":
      return "red";
    case "valido":
      return "green";
    case "invalido":
      return "red";
    default:
      return "yellow";
  }
};

export function Orchestrator({ logViewerRef }: LoaderContactsProps) {
  const workers = useLiveQuery(() => db.workers.toArray()) || [];

  const contactsToProcess = useLiveQuery(
    () => db.contacts.where("status").anyOf("pendiente", "enviando", "fallo_envio").toArray(),
    []
  ) || []; 

  const [config, setConfig] = useState<JSONProcessConfig | null>(null);
  const [processStatus, setProcessStatus] = useState<ProcessStatus>("Inactivo");
  const statusRef = useRef<ProcessStatus>("Inactivo");

  // Helper para actualizar el estado y la ref a la vez.
  const setStatus = (newStatus: ProcessStatus) => {
    statusRef.current = newStatus;
    setProcessStatus(newStatus);
  };

  const loadConfig = async () => {
    // No recargar si ya está cargado.
    if (config) return;
    const fetchedConfig = await getConfigFromJSON(
      "/data-files/process_config.json"
    );
    if (!fetchedConfig) {
      logViewerRef.current?.addLog({
        codeColor: "info",
        message: `Error al cargar la configuración`,
      });
      return;
    }
    setConfig(fetchedConfig);
  };

  const checkOperatingHours = useCallback((): { inWindow: boolean; waitMs: number } => {
    if (!config) return { inWindow: false, waitMs: 0 };

    const now = new Date();
    // Usar la zona horaria de Perú (UTC-5) para consistencia
    const peruTimeString = now.toLocaleString("en-US", {
      timeZone: "America/Lima",
    });
    const peruDate = new Date(peruTimeString);
    const currentHour = peruDate.getHours();

    logViewerRef.current?.addLog({
      codeColor: "info",
      message: `Verificando horario de operación. Hora actual en Perú (UTC-5): ${peruDate.toLocaleTimeString()}. Hora: ${currentHour}`
    });
    
    for (const window of config.config.operatingWindows) {
      if (currentHour >= window.start && currentHour < window.end) {
        return { inWindow: true, waitMs: 0 };
      }
    }

    logViewerRef.current?.addLog({
      codeColor: "yellow",
      message: `Fuera del horario de operación. El proceso se detendrá.`
    });

    // No se calcula el tiempo de espera, solo se informa que está fuera de horario.
    return { inWindow: false, waitMs: -1 };

  }, [config, logViewerRef]);

  const updateWorkerStatus = async (
    workerId: string,
    status: WorkerStatus
  ) => {
    await db.workers.update(workerId, { status });
    logViewerRef.current?.addLog({
      codeColor: "info",
      message: `Worker ${workerId} status actualizado a ${status}`,
    });
  };

  const startProcess = async () => {
    if (!config) {
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: "Process configuration not loaded.",
      });
      return;
    }
    
    setStatus("Procesando");
    logViewerRef.current?.addLog({ codeColor: "info", message: "Iniciando proceso..." });

    const { inWindow } = checkOperatingHours();
    if (!inWindow) {
      setStatus("Detenido");
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: "Fuera del horario de operación. Proceso detenido. Reanude manualmente.",
      });
      return;
    }

    orchestrateProcess();
  };
  const orchestrateProcess = async () => {

    const WorkersActive = workers.filter((worker) => worker.activo);
    if (WorkersActive.length === 0) {
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: "No hay workers activos para iniciar el proceso.",
      });
      return;
    }

    logViewerRef.current?.addLog({
      codeColor: "info",
      message: `Iniciando proceso en modo "${config.config.mode}" con ${WorkersActive.length} workers.`,
    });

    const workerPromises = WorkersActive.map((worker) =>
      processContactsForWorker(worker, config)
    );

    await Promise.all(workerPromises);

    logViewerRef.current?.addLog({
      codeColor: "green",
      message: "Todos los workers han finalizado sus tareas.",
    });
  };

  const processContactsForWorker = async (
    worker: Worker,
    config: JSONProcessConfig
  ) => {
    await updateWorkerStatus(worker.instancia, "ocupado");
    
    // El bucle se ejecuta mientras el estado sea 'Procesando'
    while (statusRef.current === "Procesando") {
      let contactToProcess: Contact | undefined;

      // Pausa variable entre mensajes
      if (config.config.pauseBetweenMessagesMs > 0) {
        const delay = Math.random() * config.config.pauseBetweenMessagesMs;
        logViewerRef.current?.addLog({
          codeColor: "info",
          message: `Worker ${worker.instancia} esperando ${delay.toFixed(0)}ms...`
        });
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      // Volver a verificar el estado después de la pausa
      if (statusRef.current !== "Procesando") {
        logViewerRef.current?.addLog({ codeColor: "yellow", message: `Worker ${worker.instancia} deteniéndose debido a cambio de estado.` });
        break;
      }
      
      // Transacción atómica para reclamar un contacto
      await db.transaction("rw", db.contacts, async () => {
        const pendingContact = await db.contacts
          .where("status")
          .equals("pendiente")
          .first();

        if (pendingContact) {
          await db.contacts.update(pendingContact.number, {
            status: "enviando",
          });
          contactToProcess = { ...pendingContact, status: "enviando" };
        }
      });

      if (!contactToProcess) {
        logViewerRef.current?.addLog({
          codeColor: "yellow",
          message: `Worker ${worker.instancia} no encontró más contactos pendientes.`,
        });
        break; // Salir del bucle si no hay más contactos
      }

      const { number } = contactToProcess;

      try {
        if (config.config.mode === "Validación") {
          const result = await validateContact(worker, number);
          const newStatus: ContactStatus = result.exists ? "valido" : "invalido";
          await db.contacts.update(number, { status: newStatus });
          logViewerRef.current?.addLog({
            codeColor: "green",
            message: `Worker ${worker.instancia}: Contacto ${number} validado como ${newStatus}.`,
          });
        } else if (config.config.mode === "Envío") {
          const payload = { ...config.payload, number };
          const result = await sendPayload(worker, config.config.endpoint, payload);
          const newStatus: ContactStatus = result.success ? "enviado" : "fallo_envio";
          await db.contacts.update(number, { status: newStatus });
          logViewerRef.current?.addLog({
            codeColor: "green",
            message: `Worker ${worker.instancia}: Mensaje a ${number} resultó en ${newStatus}.`,
          });
        }
      } catch (error) {
        const newStatus: ContactStatus = "fallo_envio";
        await db.contacts.update(number, { status: newStatus });
        logViewerRef.current?.addLog({
          codeColor: "red",
          message: `Error procesando contacto ${number} con worker ${worker.instancia}: ${error}`,
        });
        // Considerar si se debe reintentar o manejar el fallo del worker
      }
    }

    await updateWorkerStatus(worker.instancia, "libre");
  };

  const pauseProcess = () => {
    if (statusRef.current === "Procesando") {
      setStatus("Pausado");
      logViewerRef.current?.addLog({ codeColor: "yellow", message: "Proceso pausado por el usuario. Los workers terminarán su tarea actual." });
    }
  };

  const resumeProcess = () => {
    if (statusRef.current === "Pausado" || statusRef.current === "Detenido") {
      logViewerRef.current?.addLog({ codeColor: "info", message: "Reanudando proceso..." });
      startProcess(); // Re-chequea horarios y arranca de nuevo
    }
  };

  const stopProcess = () => {
    setStatus("Detenido");
    logViewerRef.current?.addLog({ codeColor: "red", message: "Proceso detenido por el usuario. Los workers se detendrán." });
  };

  useEffect(() => {
    loadConfig();
  }, []);

  return (
    <ScrollArea className="h-full w-full">
      <div className="flex gap-2 p-2">
        <Button onClick={startProcess} disabled={processStatus === "Procesando"}>Iniciar</Button>
        <Button onClick={pauseProcess} disabled={processStatus !== "Procesando"} variant="secondary">Pausar</Button>
        <Button onClick={resumeProcess} disabled={processStatus !== "Pausado" && processStatus !== "Detenido"}>Reanudar</Button>
        <Button onClick={stopProcess} disabled={processStatus === "Inactivo" || processStatus === "Detenido"} variant="destructive">Detener</Button>
        <div className="flex items-center ml-auto">
          <span className="font-semibold mr-2">Estado:</span><span>{processStatus}</span>
        </div>
      </div>
      <div>
        {/* {Object.entries(processAssignments).map(([workerId, contacts]) => (
          <div key={workerId}>
            <h4>Worker: {workerId}</h4>
          </div>
        ))} */}
        {contactsToProcess.map((contact) => (
            <div
            key={contact.number}
            style={{
                display: "inline-block",
                width: "20px",
                height: "20px",
                backgroundColor: getStatusColor(contact.status),
                margin: "2px",
            }}
            />
        ))}
      </div>
    </ScrollArea>
  );
};