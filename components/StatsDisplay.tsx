
import React from 'react';
import { CampaignStats } from '../types';

interface StatsDisplayProps {
  stats: CampaignStats;
  status: string;
}

const StatusIndicator: React.FC<{ status: string }> = ({ status }) => {
    const statusConfig = {
        Idle: { color: 'bg-gray-500', text: 'Inactivo' },
        Running: { color: 'bg-green-500 animate-pulse', text: 'Corriendo' },
        Paused: { color: 'bg-yellow-500', text: 'Pausado' },
        Finished: { color: 'bg-blue-500', text: 'Finalizado' },
        Sleeping: { color: 'bg-indigo-500', text: 'Durmiendo' },
    };
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.Idle;

    return (
        <div className="flex items-center">
            <span className={`w-3 h-3 rounded-full mr-2 ${config.color}`}></span>
            <span className="font-semibold">{config.text}</span>
        </div>
    );
};

export const StatsDisplay: React.FC<StatsDisplayProps> = ({ stats, status }) => {
  const { total, processed, success, failed } = stats;
  const progress = total > 0 ? (processed / total) * 100 : 0;

  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-white">Estadísticas en Tiempo Real</h2>
        <StatusIndicator status={status} />
      </div>

      <div>
        <div className="flex justify-between mb-1 text-sm text-gray-400">
          <span>Progreso</span>
          <span>{processed} / {total}</span>
        </div>
        <div className="w-full bg-gray-700 rounded-full h-4">
          <div className="bg-indigo-600 h-4 rounded-full" style={{ width: `${progress}%` }}></div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
        <div className="bg-gray-700 p-4 rounded-lg">
          <p className="text-sm text-gray-400">Procesados</p>
          <p className="text-2xl font-bold text-white">{processed}</p>
        </div>
        <div className="bg-gray-700 p-4 rounded-lg">
          <p className="text-sm text-green-400">Éxitos</p>
          <p className="text-2xl font-bold text-green-500">{success}</p>
        </div>
        <div className="bg-gray-700 p-4 rounded-lg">
          <p className="text-sm text-red-400">Fallos</p>
          <p className="text-2xl font-bold text-red-500">{failed}</p>
        </div>
      </div>
    </div>
  );
};
