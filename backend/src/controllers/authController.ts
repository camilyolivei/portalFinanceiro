import type { Request, Response } from 'express';
import { AuthService } from '../services/authService.js';
import { ErroValidacao, ErroNaoEncontrado } from '../utils/erros.js';

export class AuthController {

    private authService = new AuthService();

    /* Login */
    login = async (req: Request, res: Response) => {
        try {
            const { email, password } = req.body;

            if (typeof email !== 'string' || !email.trim()) {
                throw new ErroValidacao('E-mail inválido.');
            }

            if (typeof password !== 'string' || !password.trim()) {
                throw new ErroValidacao('Senha inválida.');
            }

            const resultado = await this.authService.login(email, password);

            return res.status(200).json({
                mensagem: 'Login realizado com sucesso!',
                ...resultado
            });

        } catch (error) {
            if (error instanceof ErroNaoEncontrado) {
                return res.status(401).json({ mensagem: error.message });
            }

            if (error instanceof ErroValidacao) {
                return res.status(400).json({ mensagem: error.message });
            }

            console.error(error);

            return res.status(500).json({
                mensagem: 'Erro interno ao realizar login.'
            });
        }
    };

    /* Renovar sessão */
    refresh = async (req: Request, res: Response) => {
        try {
            const { id, idSessao, refreshToken } = req.body;

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                typeof idSessao !== 'string' ||
                typeof refreshToken !== 'string' ||
                !idSessao.trim() ||
                !refreshToken.trim()
            ) {
                throw new ErroValidacao('Dados para renovação inválidos.');
            }

            const tokens = await this.authService.renovarSessao(
                id,
                idSessao,
                refreshToken
            );

            return res.status(200).json({
                mensagem: 'Tokens renovados com sucesso!',
                tokens
            });

        } catch (error) {
            if (error instanceof ErroValidacao) {
                return res.status(401).json({ mensagem: error.message });
            }

            console.error(error);

            return res.status(500).json({
                mensagem: 'Erro interno ao renovar tokens.'
            });
        }
    };
    logout = async (req:Request,res:Response)=>{
        try{
            const usuarioId = res.locals.usuarioId;
            const tokenPayload = res.locals.tokenPayload;
            const { idSessao } = req.body;

            await this.authService.logout(
                usuarioId,
                idSessao,
                tokenPayload
            );
            return res.status(200).json({
            mensagem: 'Logout realizado com sucesso.'
            });
        }
        catch(error){
            console.error(error);

            return res.status(500).json({
                mensagem: 'Erro interno ao realizar logout.'
            });
        }
    }
    
}