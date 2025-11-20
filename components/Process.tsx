import React from 'react';
import { useProcessOrchestrator } from '../hooks/useProcessOrchestrator';

export const Campaign: React.FC = () => {
  const {
    mode, 
    setMode,
    isWarmingUp, 
    setIsWarmingUp,
    status,
    logs,
    stats,
    workers,
    startCampaign,
    pauseCampaign,
    resumeCampaign,
    stopCampaign,
    refreshWorkers,
    refreshStats,
  } = useProcessOrchestrator();

  const renderButtons = () => {
    switch (status) {
      case 'Idle':
      case 'Finished':
        return (
          <button
            style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white' }}
            onClick={startCampaign}
          >
            ▶️ Iniciar Campaña
          </button>
        );
      case 'Running':
        return (
          <button
            style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#333' }}
            onClick={pauseCampaign}
          >
            ⏸️ Pausar
          </button>
        );
      case 'Paused':
        return (
          <button
            style={{ ...buttonStyle, backgroundColor: '#17a2b8', color: 'white' }}
            onClick={resumeCampaign}
          >
            ⏯️ Reanudar
          </button>
        );
      default:
        return null;
    }
  };

  const isCampaignActive = status === 'Running' || status === 'Paused' || status === 'Sleeping';

 return (
    <div style={{ fontFamily: 'Arial, sans-serif', padding: '20px', backgroundColor: '#f4f6f8', minHeight: '100vh', color: '#333' }}>
      <h1 style={{ color: '#333', borderBottom: '2px solid #e0e0e0', paddingBottom: '10px' }}>
        Orquestador de Campañas
      </h1>

      {/* --- Panel de Control --- */}
      <div style={cardStyle}>
        <h2 style={{ marginTop: 0, color: '#333' }}>Control</h2>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px' }}>
          {renderButtons()}
          {isCampaignActive && (
            <button
              style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white' }}
              onClick={stopCampaign}
            >
              ⏹️ Detener
            </button>
          )}
          <span style={{ marginLeft: 'auto', fontWeight: 'bold', fontSize: '18px', color: '#555' }}>
            Estado: <span style={{ color: '#007bff' }}>{status}</span>
          </span>
        </div>
        
        {/* --- Opciones de Campaña --- */}
        <div style={{ display: 'flex', gap: '30px' }}>
            <div>
                <label htmlFor="mode-select" style={{ fontWeight: 'bold', marginRight: '10px', color: '#333' }}>Modo:</label>
                <select
                    id="mode-select"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as 'Validate' | 'Send')}
                    disabled={isCampaignActive}
                    style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                >
                    <option value="Validate">Validar Números</option>
                    <option value="Send">Enviar Mensajes</option>
                </select>
            </div>
            <div>
                <input
                    type="checkbox"
                    id="warming-up"
                    checked={isWarmingUp}
                    onChange={(e) => setIsWarmingUp(e.target.checked)}
                    disabled={isCampaignActive}
                />
                <label htmlFor="warming-up" style={{ marginLeft: '8px', fontWeight: 'bold', color: '#333' }}>
                    Modo Calentamiento
                </label>
            </div>
        </div>
      </div>

      {/* --- Panel de Estadísticas --- */}
      <div style={cardStyle}>
        <h2 style={{ marginTop: 0, color: '#333' }}>Estadísticas en Tiempo Real</h2>
        <div style={{ display: 'flex', justifyContent: 'space-around', gap: '15px' }}>
          <div style={{ ...statBoxStyle, backgroundColor: '#007bff' }}>
            <h3>Total</h3>
            <p style={{ fontSize: '24px', margin: 0 }}>{stats.total}</p>
          </div>
          <div style={{ ...statBoxStyle, backgroundColor: '#6c757d' }}>
            <h3>Procesados</h3>
            <p style={{ fontSize: '24px', margin: 0 }}>{stats.processed}</p>
          </div>
          <div style={{ ...statBoxStyle, backgroundColor: '#28a745' }}>
            <h3>Éxito</h3>
            <p style={{ fontSize: '24px', margin: 0 }}>{stats.success}</p>
          </div>
          <div style={{ ...statBoxStyle, backgroundColor: '#dc3545' }}>
            <h3>Fallidos</h3>
            <p style={{ fontSize: '24px', margin: 0 }}>{stats.failed}</p>
          </div>
        </div>
        {stats.total > 0 && (
            <div style={{ marginTop: '20px' }}>
                <p style={{ margin: 0, fontWeight: 'bold', color: '#333' }}>Progreso:</p>
                <div style={{ backgroundColor: '#e9ecef', borderRadius: '6px', height: '25px', overflow: 'hidden' }}>
                    <div 
                        style={{
                            width: `${(stats.processed / stats.total) * 100}%`,
                            backgroundColor: '#007bff',
                            height: '100%',
                            transition: 'width 0.5s ease-in-out',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontWeight: 'bold'
                        }}
                    >
                       {Math.round((stats.processed / stats.total) * 100)}%
                    </div>
                </div>
            </div>
        )}
      </div>

      {/* --- Panel de Logs --- */}
      <div style={cardStyle}>
        <h2 style={{ marginTop: 0, color: '#333' }}>Logs</h2>
        <div style={logStyle}>
          {logs.map((log, index) => (
            <div key={index}>{log}</div>
          ))}
        </div>
      </div>
    </div>
  );
};