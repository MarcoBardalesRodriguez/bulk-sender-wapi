"use client";

import React, { useState } from "react";
import { getConfigFromJSON } from "@/services/jsonReaderService";
import { JSONProcessConfig } from "@/types";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function LoaderConfigs() {
  const [config, setConfig] = useState<JSONProcessConfig | null>(null);

  const loadConfig = async () => {
    if (config) return; // Prevent re-loading if already loaded
    const fetchedConfig = await getConfigFromJSON(
      "/data-files/process_config.json"
    );
    if (!fetchedConfig) {
      console.error("Failed to load configuration.");
      return;
    }
    setConfig(fetchedConfig);
  };

  const ReadOnlyField = ({
    label,
    value,
  }: {
    label: string;
    value: string | number | boolean | null;
  }) => (
    <div className="grid grid-cols-3 items-center gap-4">
      <Label htmlFor={label} className="text-right">
        {label}
      </Label>
      <Input
        id={label}
        value={value === null ? "No definido" : String(value)}
        readOnly
        className="col-span-2"
      />
    </div>
  );

  return (
    <div className="h-full flex flex-col gap-4 min-h-0">
      <h3 className="font-semibold">Carga de Configuraciones</h3>
      <Button variant="outline" onClick={loadConfig}>
        Cargar
      </Button>
      {config && (
        <ScrollArea className="h-full w-full">
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Configuración del Proceso</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <ReadOnlyField label="Modo" value={config.config.mode} />
                <ReadOnlyField label="Endpoint" value={config.config.endpoint} />
                <ReadOnlyField
                  label="Validar antes de enviar"
                  value={config.config.validateBeforeSend ? "Sí" : "No"}
                />
                <ReadOnlyField
                  label="Tamaño de Lote"
                  value={config.config.batchSize}
                />
                <ReadOnlyField
                  label="Pausa entre Lotes (ms)"
                  value={config.config.pauseBetweenBatchesMs}
                />
                <ReadOnlyField
                  label="Pausa entre Mensajes (ms)"
                  value={config.config.pauseBetweenMessagesMs}
                />
                <div>
                  <Label className="font-semibold">Ventanas Operativas:</Label>
                  <div className="mt-2 space-y-2 pl-4">
                    {config.config.operatingWindows.map((window, index) => (
                      <div key={index} className="text-xs">
                        {`Ventana ${index + 1}: de ${window.start}:00 a ${
                          window.end
                        }:00`}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Payload: {config.config.endpoint}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <pre className="whitespace-pre-wrap break-all">
                  {JSON.stringify(config.payload, null, 2)}
                </pre>
              </CardContent>
            </Card>
          </div>
          <br />
          <br />
          <br />
          <br />
        </ScrollArea>
      )}
    </div>
  );
}
