
import 'dotenv/config';
import { redis } from './config/redis.js';

async function testarConexao() {
    try {
        const resposta = await redis.ping();

        console.log('Conexão com Redis:', resposta);
    } catch (error) {
        console.error('Erro ao conectar com Redis:', error);
    } finally {
        await redis.quit();
    }
}

testarConexao();
