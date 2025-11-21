"use client";

import { useState, useRef, useCallback, useEffect, use } from "react";
import {
  Contact,
  ContactStatus,
  ProcessMode,
  ProcessStats,
  ProcessStatus,
  Worker,
  JSONProcessConfig,
} from "@/types";
import { db } from "@/db";
import { validateContact, sendPayload } from "@/services/evolutionApiService";
import { getConfigFromJSON } from "@/services/jsonReaderService";
import { readCSV } from "@/utils/csvReader";
import { getWorkersFromCSV } from "@/services/csvReaderService";
import { useLiveQuery } from "dexie-react-hooks";
import { LogViewerHandle } from "@/components/LogViewer";
import { Button } from "./ui/button";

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

  const loadConfig = async () => {
    if (config) return; // Prevent re-loading if already loaded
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

  const orchestrateProcess = async () => {
    if (!config) {
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: "Process configuration not loaded.",
      });
      return;
    }
    // Retirar workers inactivos y contactos ya procesados
    const WorkersActive = workers.filter((worker) => worker.activo);
    const ContactsPending = contactsToProcess.filter(
      (contact) => contact.status === "pendiente"
    );

    // Definir numero de workers y numero de contactos a procesar
    const countWorkers = WorkersActive.length;
    const countContacts = ContactsPending.length;

    const countContactsPerWorker = Math.ceil(countContacts / countWorkers);

    // Crear los arrays de asignacion
    const processAssignments: Record<string, Contact[]> = {};

    WorkersActive.forEach((worker, index) => {
      const start = index * countContactsPerWorker;
      const end = start + countContactsPerWorker;
      processAssignments[worker.instancia] = ContactsPending.slice(start, end);
    });

    if (config.config.mode === "Validación") {
      logViewerRef.current?.addLog({
        codeColor: "info",
        message: "Iniciando proceso de validación de contactos...",
      });
      // Lógica para validación de contactos
      for (const worker of WorkersActive) {
        const assignedContacts = processAssignments[worker.instancia] || [];
        for (const contact of assignedContacts) {
          try {
            const result = await validateContact(worker, contact.number);
            logViewerRef.current?.addLog({
              codeColor: "green",
              message: `Contacto ${contact.number} validado: ${result.exists}`,
            });
            // Actualizar estado del contacto según el resultado
            contact.status = result.exists ? "valido" : "invalido";
            db.contacts.update(contact.number, { status: contact.status })
            .then(function (updated) {
                if (updated)
                    logViewerRef.current?.addLog({
                      codeColor: "info",
                      message: `Contacto ${contact.number} status actualizado a ${contact.status}`,
                    });
                else
                  logViewerRef.current?.addLog({
                    codeColor: "info",
                    message: `Nothing was updated - there was no contact with primary key: ${contact.number}`,
                  });
              });
          } catch (error) {
            logViewerRef.current?.addLog({
              codeColor: "red",
              message: `Error validando contacto ${contact.number} con worker ${worker.instancia}: ${error}`,
            });
          }
        }
      }
    } else if (config.config.mode === "Envío") {
      logViewerRef.current?.addLog({
        codeColor: "info",
        message: "Iniciando proceso de envío de mensajes...",
      });
      // Lógica para envío de mensajes
      for (const worker of WorkersActive) {
        const assignedContacts = processAssignments[worker.instancia] || [];
        for (const contact of assignedContacts) {
          try {
            const payload = {
              ...config.payload,
              number: contact.number,
            };
            const result = await sendPayload(
              worker,
              config.config.endpoint,
              payload
            );
            logViewerRef.current?.addLog({
              codeColor: "green",
              message: `Mensaje enviado al contacto ${contact.number}: ${result.success}`,
            });
            // Actualizar estado del contacto según el resultado
            db.contacts.update(contact.number, { status: contact.status })
            .then(function (updated) {
                if (updated)
                    logViewerRef.current?.addLog({
                      codeColor: "info",
                      message: `Contacto ${contact.number} status actualizado a ${contact.status}`,
                    });
                else
                  logViewerRef.current?.addLog({
                    codeColor: "info",
                    message: `Nothing was updated - there was no contact with primary key: ${contact.number}`,
                  });
              });
            contact.status = result.success ? "enviado" : "fallo_envio";
          } catch (error) {
            logViewerRef.current?.addLog({
              codeColor: "red",
              message: `Error enviando mensaje al contacto ${contact.number} con worker ${worker.instancia}: ${error}`,
            });
          }
        }
      }
    } else {
      logViewerRef.current?.addLog({
        codeColor: "red",
        message: `Modo de proceso desconocido: ${config.config.mode}`,
      });
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);




// muestra de proceso en interfaz
// consulta que obtiene todos los que estan en pendiente o enviando - ok
// mantiene en ui los que tienen error y va quitando poco a poco segun procesa cada worker

  return (
    <>
      <Button onClick={orchestrateProcess}>Iniciar Proceso</Button>

      {/* Mostrar un pequeno cubo de color por cada contacto, el color dependera del estado */}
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
    </>
  );
};




//   const [mode, setMode] = useState<ProcessMode>("Validación");
//   const [isWarmingUp, setIsWarmingUp] = useState<boolean>(false);
//   const [status, setStatus] = useState<ProcessStatus>("Inactivo");
//   const [logs, setLogs] = useState<string[]>([]);
//   const [stats, setStats] = useState<ProcessStats>({
//     total: 0,
//     processed: 0,
//     success: 0,
//     failed: 0,
//   });
//   const [overallStats, setOverallStats] = useState<ProcessStats | null>(null); // Keep overallStats
//   const workerFailures = useRef<Map<string, number>>(new Map());

//   const timeoutRef = useRef<number | null>(null);

//   /*
//    * ----------------------------------------------
//    */

//   const addLog = useCallback((message: string) => {
//     const timestamp = new Date().toLocaleTimeString();
//     setLogs((prev) => [`[${timestamp}] ${message}`, ...prev.slice(0, 99)]);
//   }, []);

//   const checkOperatingHours = useCallback(() => {
//     // Usar la zona horaria de Perú (UTC-5) para consistencia
//     const now = new Date();
//     const peruTimeString = now.toLocaleString("en-US", {
//       timeZone: "America/Lima",
//     });
//     const peruDate = new Date(peruTimeString);
//     const currentHour = peruDate.getHours();

//     addLog(
//       `Checking operating hours. Current time in Peru (UTC-5): ${peruDate.toLocaleTimeString()}. Hour: ${currentHour}`
//     );

//     for (const window of config.config.operatingWindows) {
//       if (currentHour >= window.start && currentHour < window.end) {
//         return { inWindow: true, waitMs: 0 };
//       }
//     }

//     let nextWindowStart = config.config.operatingWindows.find(
//       (w) => w.start > currentHour
//     )?.start;
//     if (!nextWindowStart) {
//       // Past last window, wait for tomorrow's first window
//       nextWindowStart = config.config.operatingWindows[0].start;
//     }

//     const nextWindowDate = new Date(peruDate.getTime()); // Start with current Peru time
//     if (nextWindowStart <= currentHour) {
//       // Tomorrow
//       nextWindowDate.setDate(nextWindowDate.getDate() + 1);
//     }
//     nextWindowDate.setHours(nextWindowStart, 0, 0, 0);

//     const waitMs = nextWindowDate.getTime() - peruDate.getTime();
//     return { inWindow: false, waitMs };
//   }, []);

//   const refreshWorkers = useCallback(async () => {
//     addLog("Refrescando lista de workers activos...");
//     try {
//       const activeWorkers: Worker[] = await getWorkersFromCSV(
//         "/data-files/workers.csv"
//       );
//       setWorkers(activeWorkers);
//       addLog(`Se encontraron ${activeWorkers.length} workers activos.`);
//     } catch (error) {
//       addLog(`Error al refrescar workers: ${(error as Error).message}`);
//     }
//   }, [addLog]);

//   const handleWorkerFailure = useCallback(
//     async (workerId: string) => {
//       const currentFailures = workerFailures.current.get(workerId) || 0;
//       workerFailures.current.set(workerId, currentFailures + 1);

//       if (currentFailures + 1 >= 5) {
//         addLog(`Worker ${workerId} has failed too many times. Disabling it.`);
//         try {
//           // TODO: La persistencia para desactivar un worker requiere un backend o la descarga manual del archivo actualizado.
//           await refreshWorkers(); // Recargar la lista de workers activos
//         } catch (error) {
//           addLog(
//             `Error disabling worker ${workerId}: ${(error as Error).message}`
//           );
//         }
//       }
//     },
//     [addLog, refreshWorkers]
//   );

//   const processBatch = useCallback(async () => {
//     addLog("Starting new batch processing cycle.");

//     const { inWindow, waitMs } = checkOperatingHours();
//     if (!inWindow) {
//       const waitHours = (waitMs / (1000 * 60 * 60)).toFixed(2);
//       addLog(`Outside operating hours. Sleeping for ${waitHours} hours.`);
//       setStatus("Detenido");
//       // Schedule a re-check after the sleep duration.
//       // The callback will set status to 'Running' which triggers the useEffect.
//       timeoutRef.current = window.setTimeout(() => {
//         if (status === "Detenido") {
//           // Ensure we only resume if still sleeping
//           setStatus("Procesando"); // This will trigger the useEffect to call processBatch
//         }
//       }, waitMs);
//       return;
//     }
//     // If we reach here, we are in operating hours.
//     // If status was 'Sleeping', it means the timeout just fired and set it to 'Running'.
//     // The useEffect will then call this processBatch.
//     // If status is not 'Running' here, it means it was paused/finished externally.
//     if (status !== "Procesando") {
//       addLog(`Process halted externally (status: ${status}).`);
//       return;
//     }

//     try {
//       const batchSize = config.config.batchSize;
//       addLog(`Fetching batch of up to ${batchSize} contacts...`);
//       const batch = await fetchContactsBatch(mode, batchSize);

//       if (batch.length === 0 && status === "Procesando") {
//         // Only finish if still running
//         addLog("No more contacts to process for this campaign. Finished!");
//         setStatus("Completado");
//         return;
//       }
//       if (batch.length === 0) {
//         // If no contacts but status is not Running, just return
//         addLog("No more contacts to process, but campaign is not running.");
//         return;
//       }

//       addLog(
//         `Found ${batch.length} contacts. Locking them with 'Enviando' status.`
//       );
//       const contactIds = batch.map((c) => c.id);
//       // La operación de "bloqueo" (cambiar estado a 'enviando') implica escribir en el CSV,
//       // lo cual no es posible directamente desde el navegador sin un backend.

//       const activeWorkers: Worker[] = await readCSV<Worker>(
//         "/data-files/workers.csv"
//       );
//       if (activeWorkers.length === 0) {
//         addLog("CRITICAL: No active workers found. Pausing campaign.");
//         setStatus("Pausado");
//         // No se puede revertir el estado de los contactos sin un backend.
//         return;
//       }

//       const campaign = await getCampaignPayload(); // Fetch campaign details
//       if (mode === "Envío" && !campaign) {
//         addLog(
//           "CRITICAL: Campaign configuration (payload) not found. Pausing campaign."
//         );
//         setStatus("Pausado");
//         return;
//       }

//       const messagePayload = mode === "Envío" ? campaign : null;
//       if (mode === "Envío" && messagePayload) {
//         addLog("Successfully loaded campaign message configuration.");
//       }

//       addLog(
//         `Processing ${batch.length} contacts with ${activeWorkers.length} workers.`
//       );
//       const promises = batch.map((contact, index) => {
//         const worker = activeWorkers[index % activeWorkers.length];

//         const process = async () => {
//           await new Promise((resolve) =>
//             setTimeout(
//               resolve,
//               Math.random() * config.config.pauseBetweenMessagesMs
//             )
//           );
//           // Check if campaign was paused/stopped while waiting for message delay
//           if (status !== "Procesando") {
//             // Use current status from closure
//             throw new Error("Campaign halted during message delay.");
//           }
//           if (mode === "Validación") {
//             const result = await evolutionApiService.validateContact(
//               worker,
//               contact.numero
//             );
//             return {
//               contactId: contact.id,
//               workerId: worker.instancia,
//               success: result.exists,
//             };
//           } else {
//             if (!messagePayload) {
//               throw new Error("Message payload is not available for sending.");
//             }
//             // Construye el payload final para este contacto específico
//             const contactPayload = {
//               ...messagePayload,
//               number: contact.numero,
//             };

//             addLog(
//               `Enviando payload a evolutionApiService.sendPayload con worker ${worker.instancia} y contacto ${contact.numero}`
//             );

//             const result = await evolutionApiService.sendPayload(
//               worker,
//               "sendList",
//               contactPayload
//             );
//             return {
//               contactId: contact.id,
//               workerId: worker.instancia,
//               success: result.success,
//             };
//           }
//         };
//         return process();
//       });

//       const results = await Promise.allSettled(promises); // Wait for all messages in batch

//       const successfulUpdates: string[] = [];
//       const failedUpdates: string[] = [];
//       const workerAssignments: Record<string, string> = {};

//       results.forEach((res) => {
//         if (res.status === "fulfilled" && res.value.success) {
//           successfulUpdates.push(res.value.contactId);
//           addLog(
//             `SUCCESS: Contact ${res.value.contactId} processed by worker ${res.value.workerId}.`
//           );
//           workerAssignments[res.value.contactId] = res.value.workerId;
//         } else {
//           const contactId =
//             res.status === "fulfilled"
//               ? res.value.contactId
//               : res.reason?.contactId;
//           const workerId =
//             res.status === "fulfilled"
//               ? res.value.workerId
//               : res.reason?.workerId;
//           if (contactId) failedUpdates.push(contactId);

//           if (workerId) handleWorkerFailure(workerId);

//           if (contactId)
//             addLog(
//               `FAILED: Contact ${contactId} processed by worker ${
//                 workerId || "N/A"
//               }.`
//             );
//           if (contactId && workerId) workerAssignments[contactId] = workerId;
//           addLog(
//             `Processing failed for a contact. Reason: ${
//               res.status === "rejected"
//                 ? res.reason.message
//                 : "API returned failure"
//             }`
//           );
//         }
//       });

//       // Only update statuses if the campaign is still running
//       if (status !== "Procesando") {
//         addLog(
//           "Campaign status changed during batch processing. Skipping database updates for this batch."
//         );
//         return;
//       }

//       addLog("Updating contact statuses in database...");
//       const successStatus = mode === "Validación" ? "valido" : "enviado";
//       const failureStatus = mode === "Validación" ? "invalido" : "fallo_envio";

//       // Las actualizaciones de estado implican escribir en el CSV, lo cual no es posible
//       // directamente desde el navegador. Se requerirá un backend o descarga manual.

//       const batchSuccessCount = successfulUpdates.length;
//       const batchFailedCount = failedUpdates.length;

//       setStats((prev) => ({
//         ...prev,
//         processed: Math.min(prev.processed + batch.length, prev.total),
//         success: prev.success + batchSuccessCount,
//         failed: prev.failed + batchFailedCount,
//       }));

//       addLog(
//         `Batch finished. Success: ${batchSuccessCount}, Failed: ${batchFailedCount}.`
//       );
//     } catch (error: any) {
//       addLog(
//         `An unexpected error occurred: ${(error as Error).message}. Pausing.`
//       );
//       setStatus("Pausado");
//       return;
//     }

//     const pauseDuration = config.config.pauseBetweenBatchesMs;
//     addLog(`Waiting for ${pauseDuration / 1000} seconds before next batch.`);
//     timeoutRef.current = window.setTimeout(() => {
//       if (status === "Procesando") {
//         // Only continue if still running
//         setStatus("Procesando"); // This will trigger the useEffect to call processBatch
//       }
//     }, pauseDuration);
//   }, [
//     addLog,
//     checkOperatingHours,
//     setStatus,
//     status, // Dependency for internal status checks and timeout callbacks
//     isWarmingUp,
//     mode,
//     setStats,
//     evolutionApiService,
//     handleWorkerFailure,
//   ]);

//   const startCampaign = useCallback(async () => {
//     setLogs([]);
//     setStats({ total: 0, processed: 0, success: 0, failed: 0 });
//     setStatus("Procesando");
//     // processBatch will be called by the useEffect below when status becomes 'Running'
//   }, [mode, addLog]);

//   const pauseCampaign = useCallback(() => {
//     if (timeoutRef.current) {
//       clearTimeout(timeoutRef.current);
//       timeoutRef.current = null;
//     }
//     setStatus("Pausado");
//     addLog("Campaign paused by user.");
//   }, [addLog]);

//   const resumeCampaign = useCallback(() => {
//     setStatus("Procesando");
//     addLog("Campaign resumed. Waiting for next batch cycle.");
//   }, [addLog]);

//   const stopCampaign = useCallback(() => {
//     if (timeoutRef.current) {
//       clearTimeout(timeoutRef.current);
//       timeoutRef.current = null;
//     }
//     setStatus("Completado");
//     addLog("Campaña finalizada forzosamente por el usuario.");
//   }, [addLog]);

//   const refreshStats = useCallback(async () => {
//     addLog(`Obteniendo estadísticas de los archivos...`);
//     const newStats = await getCampaignStats();
//     setOverallStats(newStats);
//     addLog("Estadísticas actualizadas.");
//   }, [addLog]);

//   useEffect(() => {
//     // Este efecto es el despachador central para processBatch
//     if (status === "Procesando") {
//       // Limpia cualquier timeout existente para prevenir llamadas duplicadas
//       if (timeoutRef.current) {
//         clearTimeout(timeoutRef.current);
//         timeoutRef.current = null;
//       }
//       processBatch();
//     }

//     // Función de limpieza para el timeout cuando el estado cambia o el componente se desmonta
//     return () => {
//       if (timeoutRef.current) {
//         clearTimeout(timeoutRef.current);
//         timeoutRef.current = null;
//       }
//     };
//   }, [status, processBatch]);

//   // Efecto para cargar los workers activos al montar el componente
//   useEffect(() => {
//     const fetchInitialWorkers = async () => {
//       refreshWorkers(); // Usamos la nueva función para cargar los workers iniciales
//     };
//     fetchInitialWorkers();
//   }, [refreshWorkers]);

//   return {
//     mode,
//     setMode,
//     isWarmingUp,
//     setIsWarmingUp,
//     status,
//     logs,
//     stats,
//     workers,
//     startCampaign,
//     pauseCampaign,
//     resumeCampaign,
//     stopCampaign,
//     refreshWorkers,
//     refreshStats,
//   };
// }






// const fetchContactsBatch = async (
//   mode: ProcessMode,
//   batchSize: number
// ): Promise<any[]> => {
//   try {
//     const contacts: any[] = await readCSV<any>("/data-files/contacts.csv");

//     let filter;
//     if (mode === "Validación") {
//       filter = (contact: any) => contact.estado === "pendiente";
//     } else {
//       // 'Send' mode
//       filter = (contact: any) =>
//         contact.estado === "pendiente" || contact.estado === "valido";
//     }

//     // Aplicar el filtro y limitar el tamaño del lote
//     const batch = contacts.filter(filter).slice(0, batchSize);
//     return batch;
//   } catch (error) {
//     console.error("Error fetching contacts batch from CSV:", error);
//     return [];
//   }
// };

// const updateContactsStatus = async (
//   contactIds: string[],
//   status: ContactStatus,
//   workerIds?: Record<string, string>
// ): Promise<void> => {
//   try {
//     const contacts: any[] = await readCSV<any>("/data-files/contacts.csv");

//     // Actualizar el estado de los contactos en memoria
//     contacts.forEach((contact) => {
//       if (contactIds.includes(contact.id)) {
//         contact.estado = status;
//         contact.updated = new Date().toISOString(); // Marcar la fecha de actualización
//         if (workerIds && workerIds[contact.id]) {
//           contact.worker_id = workerIds[contact.id]; // Asignar el worker si existe
//         }
//       }
//     });

//     // TODO: Escribir de vuelta al CSV - esto requiere un backend o una funcionalidad de descarga manual.
//   } catch (error) {
//     console.error("Error updating contacts status in CSV:", error);
//   }
// };

// const getTotalContactsForCampaign = async (): Promise<number> => {
//   try {
//     const contacts: any[] = await readCSV<any>("/data-files/contacts.csv");
//     return contacts.length;
//   } catch (error) {
//     console.error("Error getting total contacts count from CSV:", error);
//     return 0;
//   }
// };

// const getCampaignStats = async (): Promise<ProcessStats> => {
//   try {
//     const campaignContacts: any[] = await readCSV<any>(
//       "/data-files/contacts.csv"
//     );

//     // Contar contactos por estado
//     const pending = campaignContacts.filter(
//       (contact) => contact.estado === "pendiente"
//     ).length;
//     const valido = campaignContacts.filter(
//       (contact) => contact.estado === "valido"
//     ).length;
//     const enviado = campaignContacts.filter(
//       (contact) => contact.estado === "enviado"
//     ).length;
//     const invalido = campaignContacts.filter(
//       (contact) => contact.estado === "invalido"
//     ).length;
//     const fallo_envio = campaignContacts.filter(
//       (contact) => contact.estado === "fallo_envio"
//     ).length;

//     const total = campaignContacts.length;
//     const processed = total - pending;
//     const success = valido + enviado;
//     const failed = invalido + fallo_envio;

//     return {
//       total,
//       processed,
//       success,
//       failed,
//       pending,
//     };
//   } catch (error) {
//     console.error("Error getting campaign stats from CSV:", error);
//     return { total: 0, processed: 0, success: 0, failed: 0 };
//   }
// };

// const getCampaignPayload = async () => {
//   try {
//     const response = await fetch("/data-files/campaign_payload_config.json");
//     const campaignPayload = await response.json();
//     return campaignPayload;
//   } catch (error) {
//     console.error(
//       "Error getting campaign message configuration from CSV:",
//       error
//     );
//     return null;
//   }
// };
