import React from 'react';
import { CampaignStats } from '../types';

interface OverallStatsDisplayProps {
  stats: CampaignStats;
}

const StatCard: React.FC<{ title: string; value: number | string; colorClass?: string }> = ({ title, value, colorClass = 'text-white' }) => (
  <div className="bg-gray-700 p-3 rounded-lg text-center">
    <p className="text-sm text-gray-400">{title}</p>
    <p className={`text-xl font-bold ${colorClass}`}>{value}</p>
  </div>
);

export const OverallStatsDisplay: React.FC<OverallStatsDisplayProps> = ({ stats }) => {
  // Usamos el desglose detallado si está disponible, si no, usamos los valores por defecto.
  const total = stats.total ?? 0;
  const pending = stats.pending ?? 0;
  // Los éxitos históricos son la suma de los validados y los enviados.
  const totalSuccess = (stats.valid ?? 0) + (stats.sent ?? 0);
  const totalFailed = (stats.invalid ?? 0) + (stats.failed_send ?? 0);

  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg space-y-4">
      <h3 className="text-xl font-bold text-white">Resumen General de la Campaña</h3>
      
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard 
          title="Total Contactos" 
          value={total} 
        />
        <StatCard 
          title="Pendientes" 
          value={pending}
          colorClass="text-yellow-400"
        />
        <StatCard 
          title="Éxitos (Hist.)" 
          value={totalSuccess} 
          colorClass="text-green-400"
        />
        <StatCard 
          title="Fallos (Hist.)" 
          value={totalFailed} 
          colorClass="text-red-400"
        />
      </div>
    </div>
  );
};