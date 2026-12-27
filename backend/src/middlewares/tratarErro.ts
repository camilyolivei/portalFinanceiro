
import type { Request, Response, NextFunction } from 'express';

export const tratarErro = (
    error: any,
    req: Request,
    res: Response,
    next: NextFunction
) => {

    if (error?.type === 'entity.parse.failed') {
        return res.status(400).json({
            mensagem: 'O JSON enviado é inválido.'
        });
    }

    if (error?.type === 'entity.too.large') {
        return res.status(413).json({
            mensagem: 'O corpo da requisição é grande demais.'
        });
    }

    if (error instanceof URIError) {
        return res.status(400).json({
            mensagem: 'Informe um ID válido.'
        });
    }

    console.error(error);

    return res.status(500).json({
        mensagem: 'Erro interno do servidor.'
    });
};
