import React from 'react';
import { Worker } from '../types';

interface WorkerStatusProps {
  workers: Worker[];
  onRefreshWorkers: () => void; // Nueva prop para la función de refresco
}

export const WorkerStatus: React.FC<WorkerStatusProps> = ({ workers, onRefreshWorkers }) => {
  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-white">Estado de los Workers</h2>
        <button
          onClick={onRefreshWorkers}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-sm font-medium transition-colors duration-200"
        >
          Recargar Workers
        </button>
      </div>
      {workers.length > 0 ? (
        <ul className="space-y-3">
          {workers.map((worker) => (
            <li key={worker.instancia} className="flex items-center justify-between p-3 bg-gray-700 rounded-md">
              <div className="flex items-center">
                <span className="w-3 h-3 bg-green-500 rounded-full mr-3"></span>
                <span className="font-mono text-sm text-gray-300">{worker.instancia}</span>
              </div>
              <span className="text-xs text-gray-400">{worker.server}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-gray-500">No se encontraron workers activos. Por favor, verifica la base de datos y la conexión.</p>
      )}
    </div>
  );
};