// import React from 'react';
// import { useCampaignOrchestrator } from './hooks/useCampaignOrchestrator';
// import { CampaignControls } from './components/CampaignControls';
// import { StatsDisplay } from './components/StatsDisplay';
// import { WorkerStatus } from './components/WorkerStatus';
// import { LogViewer } from './components/LogViewer';
// import { OverallStatsDisplay } from './components/OverallStatsDisplay';

// function App() {
//   const {
//     campaignId, setCampaignId,
//     mode, setMode,
//     isWarmingUp, setIsWarmingUp,
//     status,
//     logs,
//     stats,
//     overallStats,
//     workers,
//     startCampaign,
//     pauseCampaign,
//     resumeCampaign,
//     stopCampaign,
//     refreshWorkers,
//     refreshStats,
//   } = useCampaignOrchestrator();

//   return (
//     <div className="min-h-screen bg-gray-900 text-gray-100 p-4 sm:p-6 lg:p-8">
//       <div className="max-w-7xl mx-auto">
//         <header className="mb-8">
//           <h1 className="text-4xl font-extrabold text-white text-center">
//             Motor de Envío Frontend-Driven
//           </h1>
//           <p className="text-center text-gray-400 mt-2">
//             Orquestación de campañas de mensajería masiva directamente desde tu navegador.
//           </p>
//         </header>

//         <main className="grid grid-cols-1 lg:grid-cols-5 gap-8">
//           <div className="lg:col-span-2 space-y-8">
//              <CampaignControls
//               campaignId={campaignId}
//               setCampaignId={setCampaignId}
//               mode={mode}
//               setMode={setMode}
//               isWarmingUp={isWarmingUp}
//               setIsWarmingUp={setIsWarmingUp}
//               status={status}
//               onStart={startCampaign}
//               onPause={pauseCampaign}
//               onResume={resumeCampaign}
//               onStop={stopCampaign}
//               onRefreshStats={refreshStats}
//             />
//             {overallStats && <OverallStatsDisplay stats={overallStats} />}
//             <StatsDisplay stats={stats} status={status} />
//             <WorkerStatus workers={workers} onRefreshWorkers={refreshWorkers} /> {/* Pasamos la función al componente */}
//           </div>
//           <div className="lg:col-span-3">
//             <LogViewer logs={logs} />
//           </div>
//         </main>

//         <footer className="text-center text-gray-500 mt-12">
//             <p>&copy; {new Date().getFullYear()} Frontend-Driven Engine. All rights reserved.</p>
//         </footer>
//       </div>
//     </div>
//   );
// }

// export default App;




import React, { useRef } from 'react';
import { LoaderContacts } from "@/components/ComponentLoaderContacts";
import { LoaderWorkers } from "@/components/ComponentLoaderWorkers";
import { LoaderConfigs } from "@/components/ComponentLoaderConfigs";
import { Orchestrator } from '@/components/ComponentOrchestrator';
import { LoaderLogs } from "@/components/ComponentLoaderLogs";
import { LogViewerHandle } from '@/components/LogViewer';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

function App() {
  const logViewerRef = useRef<LogViewerHandle>(null);

  return (
    <ResizablePanelGroup
      direction="horizontal"
      className="w-full h-full border"
    >

      {/* ====COLUMNA==== */}
      <ResizablePanel defaultSize={25}>
        <ResizablePanelGroup direction="vertical">

          {/* ====FILA==== */}
          <ResizablePanel defaultSize={50}>
            <div className="h-full p-4">
              {/* Componente de carga de trabajadores */}
              <LoaderWorkers logViewerRef={logViewerRef} />
            </div>
          </ResizablePanel>
          <ResizableHandle />

          {/* ====FILA==== */}
          <ResizablePanel defaultSize={50}>
            <div className="h-full p-4">
              {/* Componente de carga de contactos */}
              <LoaderContacts logViewerRef={logViewerRef} />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
      <ResizableHandle />

      {/* ====COLUMNA==== */}
      <ResizablePanel defaultSize={50}>
        <div className="h-full p-4">
          {/* Componente Orquestador */}
          <Orchestrator logViewerRef={logViewerRef} />
        </div>
      </ResizablePanel>
      <ResizableHandle />

      {/* ====COLUMNA==== */}
      <ResizablePanel defaultSize={25}>
        <ResizablePanelGroup direction="vertical">

          {/* ====FILA==== */}
          <ResizablePanel defaultSize={50}>
            <div className="h-full p-4">
              {/* Componente de carga de configuraciones */}
              <LoaderConfigs />
            </div>
          </ResizablePanel>
          <ResizableHandle />

          {/* ====FILA==== */}
          <ResizablePanel defaultSize={50}>
            <div className="h-full">
              {/* Componente de carga de logs */}
              <LoaderLogs ref={logViewerRef} />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

export default App;
