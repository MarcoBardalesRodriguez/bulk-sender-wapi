import React from 'react';
import { Worker } from '../types';

interface WorkerStatusProps {
  workers: Worker[];
}

export const WorkerStatus: React.FC<WorkerStatusProps> = ({ workers }) => {
  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-white mb-4">Estado de los Workers</h2>
      {workers.length > 0 ? (
        <ul className="space-y-3">
          {workers.map((worker) => (
            <li key={worker.id} className="flex items-center justify-between p-3 bg-gray-700 rounded-md">
              <div className="flex items-center">
                <span className="w-3 h-3 bg-green-500 rounded-full mr-3"></span>
                <span className="font-mono text-sm text-gray-300">{worker.id}</span>
              </div>
              <span className="text-xs text-gray-400">{worker.url_base}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-gray-500">No se encontraron workers activos. Por favor, verifica la base de datos y la conexión.</p>
      )}
    </div>
  );
};