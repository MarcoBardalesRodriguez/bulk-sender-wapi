import { Worker } from '../types';
import { BASE_URL, INSTANCE_NAME, API_KEY } from '../constants';

const simulateApiCall = <T,>(data: T): Promise<T> => {
  const delay = 500 + Math.random() * 1000;
  const succeed = Math.random() > 0.1; // 90% success rate

  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (succeed) {
        resolve(data);
      } else {
        reject(new Error('Simulated API Error'));
      }
    }, delay);
  });
};

export const validateContact = async (
  worker: Worker,
  contactNumber: string
): Promise<{ exists: boolean }> => {
  console.log(`Validating ${contactNumber} with worker ${worker.id} at ${worker.server}`);
  // In a real implementation:
  // const response = await fetch(`${worker.url_base}/contacts/check-number`, {
  //   method: 'POST',
  //   headers: { 'apikey': worker.api_key, 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ number: contactNumber })
  // });
  // if (!response.ok) throw new Error('Validation failed');
  // const result = await response.json();
  // return { exists: result.exists };

  // Mock implementation:
  await simulateApiCall({});
  return { exists: Math.random() > 0.15 }; // 85% of numbers are "valid"
};


/**
 * Envía un payload genérico a un endpoint de mensaje de la API de Evolution.
 * @param worker El trabajador que envía el mensaje.
 * @param endpoint El endpoint específico del mensaje (ej. 'sendList', 'sendText', 'sendButtons').
 * @param payload El cuerpo (body) de la solicitud que se enviará a la API.
 * @returns Un objeto indicando si el envío fue exitoso.
 */
export const sendPayload = async (
  worker: Worker,
  endpoint: 'sendList' | 'sendText' | 'sendButtons',
  payload: Record<string, any>
): Promise<{ success: boolean }> => {
  // Asegurarse de que la URL sea absoluta
  let serverUrl = worker.server;
  if (!serverUrl.startsWith('http://') && !serverUrl.startsWith('https://')) {
    serverUrl = `https://${serverUrl}`;
  }
  const url = `${serverUrl}/message/${endpoint}/${worker.instancia}`;

  const options = {
    method: 'POST',
    headers: { 'apikey': worker.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  };

  try {
    console.log(`[EvolutionAPI] Sending ${endpoint} to ${payload.number} via worker ${worker.id}`);
    console.log(`[EvolutionAPI] Payload:`, JSON.stringify(payload).substring(0, 200) + '...');

    const response = await fetch(url, options);
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Error en la solicitud HTTP: ${response.status} ${response.statusText} - Detalles: ${errorBody}`);
    }
    const data = await response.json();
    console.log(`[EvolutionAPI] Message sent successfully to ${payload.number}. Response:`, data);
    return { success: true };
  } catch (error) {
    console.error(`[EvolutionAPI] Error sending message to ${payload.number}:`, (error as Error).message);
    return { success: false };
  }
};