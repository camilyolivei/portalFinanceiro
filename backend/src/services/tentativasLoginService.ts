import { redis } from '../config/redis.js';

const LIMITE_TENTATIVAS = 5;
const TEMPO_BLOQUEIO = 15 * 60;

export class TentativasLoginService {

    verificarBloqueio = async (ip: string) => {
        const chave = `login:tentativas:${ip}`;

        const tentativas = Number(await redis.get(chave) ?? 0);

        if (tentativas >= LIMITE_TENTATIVAS) {
            return await redis.ttl(chave);
        }

        return 0;
    };

   registrarFalha = async (ip: string) => {
        const chave = `login:tentativas:${ip}`;

        const tentativas = await redis.incr(chave);

        await redis.expire(chave, TEMPO_BLOQUEIO);

        return tentativas;
    };
    

    limparTentativas = async (ip: string) => {
        await redis.del(`login:tentativas:${ip}`);
    };
}