import jwt from 'jsonwebtoken';
import { randomUUID, createHash } from 'crypto';
import { redis } from '../config/redis.js';
import { ErroValidacao } from '../utils/erros.js';
import type { TokenPayload } from '../interfaces/tokenInterface.js';


export class TokenService {

    /* Gerar Acess Token */
    gerarAcessToken = (id:number)=>{
        const secret = process.env.JWT_SECRET

        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new ErroValidacao('ID inválido.');
        }

        if(!secret || secret.length < 32){
            throw new ErroValidacao("JWT_SECRET não configurado ou inválido.")
        }

        const jti = randomUUID()

        const token = jwt.sign(
            {},
            secret,
            {
                algorithm:'HS256',
                subject:String(id),
                expiresIn:'15m',
                jwtid:jti
            }
        )
        return { token , jti}
    }
    /* Verificar AcessToken */
    verificarAcessToken = async (token:string)=>{
        const secret = process.env.JWT_SECRET

        if(!secret || secret.length < 32){
            throw new ErroValidacao("JWT_SECRET não configurado ou inválido.")
        }
        let payload;

        try {
            payload = jwt.verify(token, secret, {
                algorithms: ['HS256']
            });
        } catch (error) {
            if (error instanceof jwt.JsonWebTokenError) {
                throw new ErroValidacao('Token inválido ou expirado.');
            }
            throw error;
        }
        if (
            typeof payload === 'string' ||
            typeof payload.jti !== 'string' ||
            typeof payload.sub !== 'string' ||
            typeof payload.exp !== 'number'
        ) {
            throw new ErroValidacao('Token inválido.');
        }
        const bloqueado = await redis.exists(`bloqueado:${payload.jti}`)
        if (bloqueado) {
            throw new ErroValidacao('Token bloqueado.');
        }
        return payload
    }
    /* Bloquear Acess Token */
    bloquearToken = async (payload:TokenPayload)=>{
        if (
            typeof payload.jti !== 'string' ||
            typeof payload.exp !== 'number'
        ) {
            throw new ErroValidacao('Token inválido.');
        }
        const agora = Math.floor(Date.now()/1000)

        const segundosRestantes = payload.exp - agora;

        if(segundosRestantes > 0){
            await redis.set(
                `bloqueado:${payload.jti}`,
                '1',
                'EX',
                segundosRestantes
            );
        }
    }
    /* Gerar Refresh Token */

    gerarRefreshToken = ()=>{
        const refreshToken = randomUUID();
        const idSessao = randomUUID();
        return {refreshToken,idSessao}
    }

    /* Armazenar Refresh Token */
    armazenarRefreshToken = async (id:number,refreshToken: string,idSessao: string)=>{

        const hash = createHash('sha256').update(refreshToken).digest('hex')

        await redis.set(
            `refresh:${id}:${idSessao}`,
            hash,
            'EX',
             60 * 60 * 24 * 7
        )
    }
    /* Validar Refresh Token */
    validarRefreshToken = async (
        id: number,
        idSessao: string,
        refreshToken: string
    ) => {

        const hashRecebido = createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        const hashArmazenado = await redis.get(
            `refresh:${id}:${idSessao}`
        );

        if (!hashArmazenado || hashArmazenado !== hashRecebido) {
            throw new ErroValidacao('Refresh Token inválido ou expirado.');
        }

        return true;
    };

    /* Renovar Access Token */
    renovarAcessToken = async (
        id: number,
        idSessao: string,
        refreshToken: string
    ) => {

        const novoAcessoToken = this.gerarAcessToken(id);

        const novoRefreshToken = await this.rotacionarRefreshToken(
            id,
            idSessao,
            refreshToken
        );

        return {
            ...novoAcessoToken,
            ...novoRefreshToken
        };
    };

    /* Rotacionar Refresh Token atomicamente */
    rotacionarRefreshToken = async (
        id: number,
        idSessao: string,
        refreshToken: string
    ) => {
         if (!Number.isSafeInteger(id) || id <= 0) {
            throw new ErroValidacao('ID de usuário inválido.');
        }

        if (typeof idSessao !== 'string' || !idSessao.trim()) {
            throw new ErroValidacao('Informe o ID da sessão.');
        }

        if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
            throw new ErroValidacao('Informe o Refresh Token.');
        }


        const hashAtual = createHash('sha256')
            .update(refreshToken)
            .digest('hex');

        const novoRefreshToken = randomUUID();

        const novoHash = createHash('sha256')
            .update(novoRefreshToken)
            .digest('hex');

        const chave = `refresh:${id}:${idSessao}`;

        const script = `
            local hashArmazenado = redis.call('GET', KEYS[1])

            if not hashArmazenado then
                return 0
            end

            if hashArmazenado ~= ARGV[1] then
                return -1
            end

            redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])

            return 1
        `;

        const resultado = await redis.eval(
            script,
            1,
            chave,
            hashAtual,
            novoHash,
            String(60 * 60 * 24 * 7)
        );

        if (resultado !== 1) {
            throw new ErroValidacao(
                'Refresh Token inválido, expirado ou já utilizado.'
            );
        }

        return { refreshToken: novoRefreshToken };
    };

    invalidarTokens = async (
        id: number,
        idSessao: string,
        payload: TokenPayload
    ) => {
        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new ErroValidacao('ID de usuário inválido.');
        }

        if (typeof idSessao !== 'string' || !idSessao.trim()) {
            throw new ErroValidacao('Informe o ID da sessão.');
        }

        if (
            typeof payload.jti !== 'string' ||
            typeof payload.exp !== 'number'
        ) {
            throw new ErroValidacao('Token inválido.');
        }

        // Remove somente a sessão pertencente ao usuário autenticado.
        const resultado = await redis.del(`refresh:${id}:${idSessao}`);

        // Se a sessão não existir para esse usuário, rejeita o logout.
        if (resultado === 0) {
            throw new ErroValidacao('Sessão não encontrada.');
        }

        // Bloqueia o Access Token atual.
        await this.bloquearToken(payload);

        return true;
    };

}