import bcrypt from 'bcrypt';
import { UsuarioRepository } from '../repositories/usuarioRepository.js';
import { TokenService } from '../utils/TokenService.js';
import { ErroNaoEncontrado } from '../utils/erros.js';
import type { TokenPayload } from '../interfaces/tokenInterface.js';

export class AuthService {

    private usuarioRepository = new UsuarioRepository();
    private tokenService = new TokenService();

    /* Login */
    login = async (email: string, senha: string) => {

        if (/[\u0000-\u001F\u007F]/.test(email)) {
            throw new ErroNaoEncontrado('E-mail ou senha incorretos.');
        }

        const usuario = await this.usuarioRepository.login(email);

        if (!usuario) {
            throw new ErroNaoEncontrado('E-mail ou senha incorretos.');
        }

        const senhaValida = await bcrypt.compare(
            senha,
            usuario.password
        );

        if (!senhaValida) {
            throw new ErroNaoEncontrado('E-mail ou senha incorretos.');
        }

        const acessToken = this.tokenService.gerarAcessToken(usuario.id);

        const { refreshToken, idSessao } =
            this.tokenService.gerarRefreshToken();

        await this.tokenService.armazenarRefreshToken(
            usuario.id,
            refreshToken,
            idSessao
        );

        const { password, ...dadosUsuario } = usuario;

        return {
            usuario: dadosUsuario,
            acessToken: acessToken.token,
            refreshToken,
            idSessao
        };
    };

    /* Renovar sessão */
    renovarSessao = async (
        id: number,
        idSessao: string,
        refreshToken: string
    ) => {
        return await this.tokenService.renovarAcessToken(
            id,
            idSessao,
            refreshToken
        );
    };

    logout = async (
        usuarioId: number,
        idSessao: string,
        tokenPayload: TokenPayload
    ) => {
        return await this.tokenService.invalidarTokens(
            usuarioId,
            idSessao,
            tokenPayload
        );
    };
}