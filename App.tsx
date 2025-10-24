
import React from 'react';
import { useCampaignOrchestrator } from './hooks/useCampaignOrchestrator';
import { CampaignControls } from './components/CampaignControls';
import { StatsDisplay } from './components/StatsDisplay';
import { WorkerStatus } from './components/WorkerStatus';
import { LogViewer } from './components/LogViewer';

function App() {
  const {
    campaignId, setCampaignId,
    mode, setMode,
    isWarmingUp, setIsWarmingUp,
    status,
    logs,
    stats,
    workers,
    startCampaign,
    pauseCampaign,
    resumeCampaign
  } = useCampaignOrchestrator();

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-4xl font-extrabold text-white text-center">
            Motor de Envío Frontend-Driven
          </h1>
          <p className="text-center text-gray-400 mt-2">
            Orquestación de campañas de mensajería masiva directamente desde tu navegador.
          </p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 space-y-8">
             <CampaignControls
              campaignId={campaignId}
              setCampaignId={setCampaignId}
              mode={mode}
              setMode={setMode}
              isWarmingUp={isWarmingUp}
              setIsWarmingUp={setIsWarmingUp}
              status={status}
              onStart={startCampaign}
              onPause={pauseCampaign}
              onResume={resumeCampaign}
            />
            <StatsDisplay stats={stats} status={status} />
            <WorkerStatus workers={workers} />
          </div>
          <div className="lg:col-span-3">
            <LogViewer logs={logs} />
          </div>
        </main>
        
        <footer className="text-center text-gray-500 mt-12">
            <p>&copy; {new Date().getFullYear()} Frontend-Driven Engine. All rights reserved.</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
