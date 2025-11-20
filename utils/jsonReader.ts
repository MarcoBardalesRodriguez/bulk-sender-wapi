export async function readJSON<T>(filePath: string): Promise<T> {
  const response = await fetch(filePath);
  if (!response.ok) {
    throw new Error(`Error reading JSON file: ${response.status} ${response.statusText}`);
  }
  const data: T = await response.json();
  return data;
}