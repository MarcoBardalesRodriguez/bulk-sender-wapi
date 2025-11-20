import { Contact, Worker } from '../types';
import { readCSV } from '../utils/csvReader';


export const getWorkersFromCSV = async (filePath: string): Promise<Worker[]> => {
  const data = await readCSV<Worker>(filePath);
  return data;
};

export const getContactsFromCSV = async (filePath: string): Promise<Contact[]> => {
  const data = await readCSV<Contact>(filePath);
  return data;
};
