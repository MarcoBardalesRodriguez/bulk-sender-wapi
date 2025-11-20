import { JSONProcessConfig } from "@/types";
import { readJSON } from "@/utils/jsonReader";

export const getConfigFromJSON = async (filePath: string): Promise<JSONProcessConfig> => {
  const data = await readJSON<JSONProcessConfig>(filePath);
  return data;
}