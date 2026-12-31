import 'dotenv/config';
import { redis } from './config/redis.js';

async function testarConexao() {
    try {
        // Aguarda o Redis ficar disponível.
        if (redis.status !== 'ready') {
            await new Promise<void>((resolve, reject) => {
                redis.once('ready', resolve);
                redis.once('error', reject);
            });
        }

        const resposta = await redis.ping();

        console.log('Conexão com Redis:', resposta);
    } catch (error) {
        console.error('Erro ao conectar com Redis:', error);
    } finally {
        redis.disconnect();
    }
}

testarConexao();