import { Redis } from 'ioredis';
/*upstash*/
const url = process.env.REDIS_URL;

if (!url) {
    throw new Error('REDIS_URL não configurado.');
}

export const redis = new Redis(url, {
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false
});