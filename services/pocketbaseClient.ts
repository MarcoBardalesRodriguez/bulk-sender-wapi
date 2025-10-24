
import PocketBase from 'pocketbase';

// Es altamente recomendable usar variables de entorno para la URL de tu instancia de PocketBase.
const pocketbaseUrl = process.env.POCKETBASE_URL || 'http://127.0.0.1:8090';

if (pocketbaseUrl === 'http://127.0.0.1:8090') {
    console.warn('PocketBase URL is set to default. Configure it via environment variables or directly in services/pocketbaseClient.ts');
}

export const pb = new PocketBase(pocketbaseUrl);

// Opcional: Autenticación como admin si tus reglas de API lo requieren.
// pb.admins.authWithPassword('admin@example.com', 'YOUR_ADMIN_PASSWORD');
