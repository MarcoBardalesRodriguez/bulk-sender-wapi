
import { Worker } from '../types';

// This is a MOCK implementation. In a real scenario, this would make actual HTTP requests.
// It simulates network delay and random success/failure.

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
  contactNumber: string,
  worker: Worker
): Promise<{ exists: boolean }> => {
  console.log(`Validating ${contactNumber} with worker ${worker.id} at ${worker.url_base}`);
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

export const sendMessage = async (
  contactNumber: string,
  message: string,
  worker: Worker
): Promise<{ success: boolean }> => {
  console.log(`Sending to ${contactNumber} with worker ${worker.id}`);
  // In a real implementation:
  // const response = await fetch(`${worker.url_base}/messages/send`, {
  //   method: 'POST',
  //   headers: { 'apikey': worker.api_key, 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ number: contactNumber, textMessage: { text: message } })
  // });
  // if (!response.ok) throw new Error('Send message failed');
  // return { success: true };

  // Mock implementation:
  await simulateApiCall({});
  return { success: true };
};
