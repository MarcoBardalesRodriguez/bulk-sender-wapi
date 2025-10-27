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
 * Envía un mensaje de tipo "lista" a través de la API externa.
 * @param worker El trabajador que envía el mensaje.
 * @param contactNumber El número de contacto al que se envía el mensaje.
 * @param customMessage (Opcional) Mensaje personalizado a enviar.
 * @returns Un objeto indicando si el envío fue exitoso.
 */
export const sendMessage = async (
  worker: Worker,
  contactNumber: string,
  customMessage?: string
): Promise<{ success: boolean }> => {
  const url = `${worker.server}/message/sendList/${worker.instancia}`;

  const listPayload = {
    number: contactNumber,
    title: 'Título de nuestra Lista',
    description: 'Esta es una descripción detallada de las opciones disponibles.',
    buttonText: 'Elige una opción',
    footerText: 'Información adicional en el pie de página',
    sections: [
      {
        title: 'Título de la Primera Sección',
        rows: [
          { title: 'Opción A', description: 'Descripción para la opción A', rowId: 'unique_id_A' },
          { title: 'Opción B', description: 'Descripción para la opción B', rowId: 'unique_id_B' }
        ]
      }
    ],
    delay: 1200
  };

  const options = {
    method: 'POST',
    headers: { 'apikey': worker.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(listPayload)
  };

  try {
    console.log(`Enviando mensaje de LISTA a: ${listPayload.number} usando Worker con id ${worker.id}`);
    const response = await fetch(url, options);
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Error en la solicitud HTTP: ${response.status} ${response.statusText} - Detalles: ${errorBody}`);
    }
    const data = await response.json();
    console.log('Mensaje de LISTA enviado exitosamente:', data);
    return { success: true };
  } catch (error) {
    console.error('Error al intentar enviar el mensaje de lista:', error.message);
    return { success: false };
  }
};