import type { Request, Response, NextFunction } from 'express';
import { TentativasLoginService } from '../services/tentativasLoginService.js';

const tentativasLoginService = new TentativasLoginService();

export const limitarTentativasLogin = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const ip = req.ip ?? req.socket.remoteAddress ?? 'desconhecido';
        const tempoRestante =
            await tentativasLoginService.verificarBloqueio(ip);

        if (tempoRestante > 0) {
            res.setHeader('Retry-After', String(tempoRestante));

            return res.status(429).json({
                mensagem: 'Muitas tentativas. Tente novamente mais tarde.'
            });
        }

        return next();

    } catch (error) {
        return next(error);
    }
};