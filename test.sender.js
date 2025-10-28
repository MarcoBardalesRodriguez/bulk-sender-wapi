// sender/index.js
// Script para enviar diferentes tipos de mensajes a través de la Evolution API.

// --- Configuración Global de la API ---
const INSTANCE_NAME = 'i51908885481';
const API_KEY = 'AE3011B66576-4554-813A-D455A6AA8861'; // ¡Usar variables de entorno en producción!
const BASE_URL = 'https://main.ipanplataforma.com';
const RECIPIENT_NUMBER = '51925214315'; // Número de teléfono del destinatario

/**
 * =================================================================
 * FUNCIÓN PARA ENVIAR UN MENSAJE DE LISTA
 * =================================================================
 */
async function sendListMessage() {
  const url = `${BASE_URL}/message/sendList/${INSTANCE_NAME}`;

  const listPayload = {
    number: RECIPIENT_NUMBER,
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
    headers: { 'apikey': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(listPayload)
  };

  try {
    console.log(`Enviando mensaje de LISTA a: ${listPayload.number}`);
    console.log('Url:', url);
    console.log('Options:', options);

    
    const response = await fetch(url, options);
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Error en la solicitud HTTP: ${response.status} ${response.statusText} - Detalles: ${errorBody}`);
    }
    const data = await response.json();
    console.log('Mensaje de LISTA enviado exitosamente:', data);
  } catch (error) {
    console.error('Error al intentar enviar el mensaje de lista:', error.message);
  }
}

/**
 * =================================================================
 * FUNCIÓN PARA ENVIAR UN MENSAJE CON BOTONES
 * =================================================================
 */
async function sendButtonsMessage() {
  const url = `${BASE_URL}/message/sendButtons/${INSTANCE_NAME}`;

  // Construimos el payload basándonos en la documentación COMPLETA de OpenAPI
  const buttonsPayload = {
    number: RECIPIENT_NUMBER,
    
    // CAMBIO 1: El título a nivel principal es obligatorio.
    title: 'Confirmación de Cita', 
    
    description: 'Hola, por favor elige una de las siguientes opciones para tu cita:',
    footer: 'Gracias por tu preferencia.',
    buttons: [
      {
        // CAMBIO 2: Se añade el campo 'title' requerido para especificar el tipo de botón.
        type: 'reply', 
        displayText: '✅ Confirmar Cita', 
        id: 'confirm_appointment_123'
      },
      {
        type: 'reply',
        displayText: '🗓️ Reagendar',
        id: 'reschedule_appointment_123'
      },
      {
        type: 'reply',
        displayText: '❌ Cancelar',
        id: 'cancel_appointment_123'
      }
    ],
    delay: 1200,
    linkPreview: true
  };
  
  const options = {
    method: 'POST',
    headers: { 'apikey': API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(buttonsPayload)
  };

  try {
    console.log(`Enviando mensaje con BOTONES a: ${buttonsPayload.number}`);
    const response = await fetch(url, options);
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Error en la solicitud HTTP: ${response.status} ${response.statusText} - Detalles: ${errorBody}`);
    }
    const data = await response.json();
    console.log('Mensaje con BOTONES enviado exitosamente:', data);
  } catch (error) {
    console.error('Error al intentar enviar el mensaje con botones:', error.message);
  }
}

/**
 * =================================================================
 * FUNCIÓN PARA ENVIAR UN MENSAJE DE ENCUESTA (NUEVA)
 * =================================================================
 */
async function sendPollMessage() {
  const url = `${BASE_URL}/message/sendPoll/${INSTANCE_NAME}`;

  // Construimos el payload basándonos en la documentación de sendPoll
  const pollPayload = {
    number: RECIPIENT_NUMBER,
    name: '¿Cuál es tu lenguaje de programación preferido para backend?',
    values: [
      'JavaScript (Node.js)',
      'Python (Django/FastAPI)',
      'Java (Spring)',
      'Otro'
    ],
    selectableCount: 1, // El usuario solo puede seleccionar una opción
    delay: 1500
  };
  
  const options = {
    method: 'POST',
    headers: {
      'apikey': API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(pollPayload)
  };

  try {
    console.log(`Enviando ENCUESTA a: ${pollPayload.number}`);
    const response = await fetch(url, options);

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Error en la solicitud HTTP: ${response.status} ${response.statusText} - Detalles: ${errorBody}`);
    }

    const data = await response.json();
    console.log('ENCUESTA enviada exitosamente:', data);
  } catch (error) {
    console.error('Error al intentar enviar la encuesta:', error.message);
  }
}


/**
 * =================================================================
 * PUNTO DE ENTRADA - EJECUCIÓN DEL SCRIPT
 * =================================================================
 * Descomenta la función que deseas ejecutar.
 */
(async () => {
  await sendListMessage();
//   await sendButtonsMessage();
  // await sendPollMessage();
})();