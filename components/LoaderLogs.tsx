import React, { useRef } from 'react';
import { LogViewer, LogViewerHandle } from '@/components/LogViewer';
import { Button } from '@/components/ui/button';

export function LoaderLogs() {
  // 1. Crea una ref para el LogViewer.
  const logViewerRef = useRef<LogViewerHandle>(null);

  // 2. Define una función para agregar logs usando la ref.
  //    Esta función NO necesita estar dentro de un `useCallback` si no se pasa como prop.
  const handleAddLog = () => {
    const newLog = {
      codeColor: (["info", "green", "yellow", "red"] as const)[Math.floor(Math.random() * 4)],
      message: `Este es un nuevo log a las ${new Date().toLocaleTimeString()}`
    };

    // Llama a la función `addLog` expuesta por el componente hijo.
    // Esto solo re-renderiza LogViewer, no ParentComponent.
    logViewerRef.current?.addLog(newLog);
  };

  console.log("ParentComponent se ha renderizado"); // Verás esto solo una vez al inicio.

  return (
    <div className="">
      <Button onClick={handleAddLog}>
        Agregar Log
      </Button>

      {/* 3. Pasa la ref al componente LogViewer. */}
      <LogViewer ref={logViewerRef} logs={[]} />
    </div>
  );
}