import type { Request, Response } from 'express';
import { AuthService } from '../services/authService.js';
import { ErroValidacao , ErroNaoEncontrado} from '../utils/erros.js';
import { TentativasLoginService, type ReservaLogin } from '../services/tentativasLoginService.js';
import { UsuarioService } from '../services/usuarioService.js';
import { redis } from '../config/redis.js';

export class AuthController {

    private authService = new AuthService();
    private tentativasLoginService = new TentativasLoginService();
    private usuarioService = new UsuarioService();

    /* Login */
    login = async (req: Request, res: Response) => {

        let reserva: ReservaLogin | undefined;

        try {
            const ip = req.ip ?? req.socket.remoteAddress;

            if (!ip) {
                throw new Error('Não foi possível identificar o IP da requisição.');
            }

            if (!req.is('application/json')) {
                throw new ErroValidacao('E-mail inválido.');
            }

            const { email, password } = req.body ?? {};

            if (typeof email !== 'string' || !email.trim()) {
                throw new ErroValidacao('E-mail inválido.');
            }

            if (typeof password !== 'string' || !password.trim()) {
                throw new ErroValidacao('Senha inválida.');
            }

            const usuario = await this.authService.buscarUsuarioLogin(email);

            // Reserva a tentativa antes de comparar a senha
            const resultado = await this.tentativasLoginService.reservarTentativa(
                ip,
                usuario?.id
            );

            if (!resultado.permitido) {
                res.setHeader('Retry-After', String(resultado.tempoRestante));

                return res.status(429).json({
                    mensagem: 'Muitas tentativas. Tente novamente mais tarde.'
                });
            }

            reserva = resultado.reserva;

            const senhaValida = usuario !== undefined &&
                await this.authService.validarSenha(password, usuario.password);

            if (!senhaValida) {
                try {
                    await this.tentativasLoginService.registrarFalha(reserva);
                    reserva = undefined;
                } catch (erroRedis) {
                    console.error('Erro ao registrar tentativa de login:', erroRedis);
                }

                return res.status(401).json({
                    mensagem: 'E-mail ou senha incorretos.'
                });
            }

            const dadosLogin = await this.authService.gerarTokens(usuario);

            try {
                await this.tentativasLoginService.registrarSucesso(reserva);
                reserva = undefined;
            } catch (erroRedis) {
                console.error('Erro ao limpar tentativas de login:', erroRedis);
            }

            return res.status(200).json({
                mensagem: 'Login realizado com sucesso!',
                ...dadosLogin
            });

        } catch (error) {
            if (error instanceof ErroValidacao) {
                return res.status(400).json({ mensagem: error.message });
            }
            if (redis.status !== 'ready') {
                return res.status(503).json({
                    mensagem: 'Serviço temporariamente indisponível.'
                });
            }

            console.error(error);

            return res.status(500).json({
                mensagem: 'Erro interno ao realizar login.'
            });

        } finally {
            // Só existe reserva aqui se ocorreu um erro inesperado
            if (reserva) {
                try {
                    await this.tentativasLoginService.liberarReserva(reserva);
                } catch (erroRedis) {
                    console.error('Erro ao liberar reserva de login:', erroRedis);
                }
            }
        }
    };

    /* Renovar sessão */
    refresh = async (req: Request, res: Response) => {
        try {
            const { id, idSessao, refreshToken } = req.body ?? {};

            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                id > 2147483647 ||
                typeof idSessao !== 'string' ||
                typeof refreshToken !== 'string' ||
                !idSessao.trim() ||
                !refreshToken.trim()
            ) {
                throw new ErroValidacao('Dados para renovação inválidos.');
            }

            try {
                await this.usuarioService.lerUmUsuario(id);
            } catch (error) {
                if (error instanceof ErroNaoEncontrado) {
                    throw new ErroValidacao(
                        'Refresh Token inválido, expirado ou já utilizado.'
                    );
                }

                throw error;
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

    logout = async (req: Request, res: Response) => {
    try {
        const usuarioId = res.locals.usuarioId;
        const tokenPayload = res.locals.tokenPayload;
        const { idSessao } = req.body ?? {};

        if (typeof idSessao !== 'string' || !idSessao.trim()) {
            throw new ErroValidacao('Informe o ID da sessão.');
        }

        await this.authService.logout(
            usuarioId,
            idSessao,
            tokenPayload
        );

        return res.status(200).json({
            mensagem: 'Logout realizado com sucesso.'
        });

    } catch (error) {
        console.error(error);

        if (error instanceof ErroValidacao) {
            return res.status(400).json({
                mensagem: error.message
            });
        }

        return res.status(500).json({
            mensagem: 'Erro interno ao realizar logout.'
        });
    }
};
    
}