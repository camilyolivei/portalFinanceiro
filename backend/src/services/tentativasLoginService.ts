import { randomUUID } from 'crypto';
import { redis } from '../config/redis.js';

const LIMITE_TENTATIVAS = 5;
const TEMPO_BLOQUEIO = 15 * 60; // segundos
const TEMPO_RESERVA = 30; // segundos: a reserva expira sozinha se a API cair no meio do login

export interface ReservaLogin {
    id: string;
    ip: string;
    usuarioId?: number | undefined;
}

export type ResultadoReserva =
    | { permitido: true; reserva: ReservaLogin }
    | { permitido: false; tempoRestante: number };

/*
    KEYS vem em pares: falhas e reservas do IP e, se o usuário existir,
    falhas e reservas do usuário.
*/

// Confere todos os limites antes de gravar qualquer reserva.
// Retorna 0 se reservou ou o tempo de espera, em segundos, se bloqueou.
const SCRIPT_RESERVAR = `
    local agora = tonumber(ARGV[2])
    local limite = tonumber(ARGV[3])
    local tempoReserva = tonumber(ARGV[4])
    local espera = 0

    for i = 1, #KEYS, 2 do
        redis.call('ZREMRANGEBYSCORE', KEYS[i + 1], '-inf', agora)

        local falhas = tonumber(redis.call('GET', KEYS[i]) or '0')
        local reservas = redis.call('ZCARD', KEYS[i + 1])

        if falhas >= limite then
            espera = math.max(espera, redis.call('TTL', KEYS[i]), 1)
        elseif falhas + reservas >= limite then
            espera = math.max(espera, 1)
        end
    end

    if espera > 0 then
        return espera
    end

    for i = 1, #KEYS, 2 do
        redis.call('ZADD', KEYS[i + 1], agora + tempoReserva * 1000, ARGV[1])
        redis.call('EXPIRE', KEYS[i + 1], tempoReserva)
    end

    return 0
`;

// Troca a reserva por uma falha e reinicia os 15 minutos.
const SCRIPT_FALHA = `
    for i = 1, #KEYS, 2 do
        redis.call('ZREM', KEYS[i + 1], ARGV[1])
        redis.call('INCR', KEYS[i])
        redis.call('EXPIRE', KEYS[i], ARGV[2])
    end

    return 1
`;

// Remove só a reserva desta requisição e limpa as falhas.
const SCRIPT_SUCESSO = `
    for i = 1, #KEYS, 2 do
        redis.call('ZREM', KEYS[i + 1], ARGV[1])
        redis.call('DEL', KEYS[i])
    end

    return 1
`;

// Remove a reserva sem contar falha (erro inesperado).
const SCRIPT_LIBERAR = `
    for i = 1, #KEYS, 2 do
        redis.call('ZREM', KEYS[i + 1], ARGV[1])
    end

    return 1
`;

export class TentativasLoginService {

    private chaves = (ip: string, usuarioId?: number) => {
        const chaves = [
            `login:tentativas:falhas:ip:${ip}`,
            `login:tentativas:reservas:ip:${ip}`
        ];

        if (usuarioId !== undefined) {
            chaves.push(
                `login:tentativas:falhas:usuario:${usuarioId}`,
                `login:tentativas:reservas:usuario:${usuarioId}`
            );
        }

        return chaves;
    };

    private executar = async (
        script: string,
        reserva: ReservaLogin,
        ...argumentos: string[]
    ) => {
        const chaves = this.chaves(reserva.ip, reserva.usuarioId);

        return await redis.eval(
            script,
            chaves.length,
            ...chaves,
            reserva.id,
            ...argumentos
        );
    };

    /* Sem usuarioId (e-mail inexistente), a tentativa conta só pelo IP */
    reservarTentativa = async (
        ip: string,
        usuarioId?: number
    ): Promise<ResultadoReserva> => {
        const reserva: ReservaLogin = { id: randomUUID(), ip, usuarioId };

        const espera = Number(await this.executar(
            SCRIPT_RESERVAR,
            reserva,
            String(Date.now()),
            String(LIMITE_TENTATIVAS),
            String(TEMPO_RESERVA)
        ));

        if (espera > 0) {
            return { permitido: false, tempoRestante: espera };
        }

        return { permitido: true, reserva };
    };

    registrarFalha = async (reserva: ReservaLogin) => {
        await this.executar(SCRIPT_FALHA, reserva, String(TEMPO_BLOQUEIO));
    };

    registrarSucesso = async (reserva: ReservaLogin) => {
        await this.executar(SCRIPT_SUCESSO, reserva);
    };

    liberarReserva = async (reserva: ReservaLogin) => {
        await this.executar(SCRIPT_LIBERAR, reserva);
    };
}
