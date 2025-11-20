import Papa from 'papaparse';


export async function readCSV<T>(filePath: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
        Papa.parse(filePath, {
            download: true, // true if file is on remote server
            header: true,
            complete: (result) => {
                resolve(result.data as T[]);
            },
            error: (error) => {
                reject(error);
            }
        });
    });
}
