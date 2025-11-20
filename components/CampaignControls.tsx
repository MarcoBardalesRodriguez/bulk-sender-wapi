
import React from 'react';
import { ProcessMode, ContactStatus } from '../types';

interface CampaignControlsProps {
  campaignId: string;
  setCampaignId: (id: string) => void;
  mode: ProcessMode;
  setMode: (mode: ProcessMode) => void;
  isWarmingUp: boolean; 
  setIsWarmingUp: (isWarmingUp: boolean) => void;
  status: ContactStatus;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRefreshStats: () => void;
}

const InputField: React.FC<{ label: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; disabled: boolean }> = ({ label, value, onChange, disabled }) => (
    <div className="relative">
        <label className="block text-sm font-medium text-gray-400">{label}</label>
        <input
            type="text"
            value={value}
            onChange={onChange}
            disabled={disabled}
            // Se añade padding a la derecha para que el texto no quede debajo del botón
            className="mt-1 block w-full bg-gray-700 border border-gray-600 rounded-md shadow-sm py-2 px-3 pr-24 text-gray-200 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm disabled:opacity-50"
        />
    </div>
);

const SelectField: React.FC<{ label: string; value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; disabled: boolean; options: {value: string, label: string}[] }> = ({ label, value, onChange, disabled, options }) => (
    <div>
        <label className="block text-sm font-medium text-gray-400">{label}</label>
        <select
            value={value}
            onChange={onChange}
            disabled={disabled}
            className="mt-1 block w-full bg-gray-700 border border-gray-600 rounded-md shadow-sm py-2 px-3 text-gray-200 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm disabled:opacity-50"
        >
            {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
        </select>
    </div>
);


export const CampaignControls: React.FC<CampaignControlsProps> = ({
  campaignId, setCampaignId, mode, setMode, isWarmingUp, setIsWarmingUp,
  status, onStart, onPause, onResume, onStop, onRefreshStats
}) => {
  const isIdle = status === 'pendiente' || status === 'enviado';
  const isRunning = status === 'enviando' || status === 'enviado';
  const isPaused = status === 'invalido';

  return (
    <div className="p-6 bg-gray-800 rounded-lg shadow-lg space-y-6">
      <h2 className="text-2xl font-bold text-white">Campaign Controls</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <InputField label="Campaign ID" value={campaignId} onChange={e => setCampaignId(e.target.value)} disabled={!isIdle} />
            {isIdle && (
                <button onClick={onRefreshStats} disabled={!campaignId} className="absolute right-2 bottom-2 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-1 px-2 rounded-md transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed">
                    Obtener Stats
                </button>
            )}
          </div>
          <SelectField 
            label="Operation Mode" 
            value={mode} 
            onChange={e => setMode(e.target.value as ProcessMode)} 
            disabled={!isIdle}
            options={[
                { value: 'Validate', label: 'Validar Contactos' },
                { value: 'Send', label: 'Enviar Mensajes' }
            ]}
          />
      </div>

      <div className="flex items-center">
          <input
              id="warmup-mode"
              type="checkbox"
              checked={isWarmingUp}
              onChange={(e) => setIsWarmingUp(e.target.checked)}
              disabled={!isIdle}
              className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-500 rounded bg-gray-700 disabled:opacity-50"
          />
          <label htmlFor="warmup-mode" className="ml-2 block text-sm text-gray-300">
              Modo Calentamiento (Lotes pequeños, pausas largas)
          </label>
      </div>

      <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
        {isIdle && (
            <button onClick={onStart} className="w-full flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-md transition duration-300 disabled:opacity-50" disabled={!campaignId}>
                Iniciar
            </button>
        )}
        {isRunning && (
            <>
                <button onClick={onPause} className="w-full flex-1 bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-md transition duration-300">
                    Pausar
                </button>
                <button onClick={onStop} className="w-full flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-md transition duration-300">
                    Finalizar
                </button>
            </>
        )}
        {isPaused && (
            <>
                <button onClick={onResume} className="w-full flex-1 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-md transition duration-300">
                    Reanudar
                </button>
                <button onClick={onStop} className="w-full flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-md transition duration-300">
                    Finalizar
                </button>
            </>
        )}
      </div>
    </div>
  );
};
