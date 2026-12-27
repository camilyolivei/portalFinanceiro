
import type { Request, Response, NextFunction } from "express";
import { TokenService } from "../services/TokenService.js";
import { UsuarioService } from "../services/usuarioService.js";
import { ErroValidacao, ErroNaoEncontrado } from "../utils/erros.js";

const tokenService = new TokenService();
const usuarioService = new UsuarioService();

export const autenticar = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authorization = req.get('Authorization');

        if (!authorization) {
            return res.status(401).json({
                mensagem: 'Token não informado.'
            });
        }

        const partes = authorization.split(' ');

        if (partes.length !== 2 || partes[0] !== 'Bearer' || !partes[1]) {
            return res.status(401).json({
                mensagem: 'Formato de token inválido.'
            });
        }

        const token = partes[1];

        const payload = await tokenService.verificarAcessToken(token);

        // Obtém o ID do usuário presente no token
        const idUsuario = Number(payload.sub);

        if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
            return res.status(401).json({
                mensagem: 'Token inválido.'
            });
        }

        // Verifica se o usuário ainda existe no banco de dados
        await usuarioService.lerUmUsuario(idUsuario);

        // Disponibiliza os dados para o Controller
        res.locals.usuarioId = idUsuario;
        res.locals.tokenPayload = payload;

        return next();

    } catch (error) {
        if (error instanceof ErroValidacao || error instanceof ErroNaoEncontrado) {
            return res.status(401).json({
                mensagem: 'Token inválido ou expirado.'
            });
        }

        return next(error);
    }
};
