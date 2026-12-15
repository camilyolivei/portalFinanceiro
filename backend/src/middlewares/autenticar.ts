import type { Request,Response,NextFunction } from "express";
import { TokenService } from "../utils/TokenService.js";
import { ErroValidacao } from "../utils/erros.js";

const tokenService = new TokenService()

export const autenticar = async (req: Request,
    res: Response,
    next: NextFunction)=>{
        try{
            const authorization = req.get('Authorization');

            if (!authorization) {
                return res.status(401).json({
                    mensagem: 'Token não informado.'
                });
            }

            const [tipo, token] = authorization.split(' ');

            if (tipo !== 'Bearer' || !token) {
            return res.status(401).json({
                mensagem: 'Formato de token inválido.'
            });
        }
        const payload = await tokenService.verificarAcessToken(token)
          // Obtém o ID do usuário presente no token
        const idUsuario = Number(payload.sub)
        if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
            return res.status(401).json({
                mensagem: 'Token inválido.'
            });
        }
         // Disponibiliza o ID para o Controller
        res.locals.usuarioId = idUsuario;
        return next();
        }
         catch (error) {
            if (error instanceof ErroValidacao) {
                return res.status(401).json({
                    mensagem: error.message
                });
            }

            return next(error);
        }

}