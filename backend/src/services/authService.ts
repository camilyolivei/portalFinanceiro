import bcrypt from 'bcrypt';
import { UsuarioRepository } from '../repositories/usuarioRepository.js';
import { TokenService } from '../services/TokenService.js';
import type { TokenPayload } from '../interfaces/tokenInterface.js';
import type { Usuario } from '../interfaces/usuarioInterface.js';

type UsuarioLogin = Pick<Usuario, 'id' | 'nome' | 'email' | 'password'>;

export class AuthService {

    private usuarioRepository = new UsuarioRepository();
    private tokenService = new TokenService();

    /* Login: busca o usuário (undefined se o e-mail não existir) */
    buscarUsuarioLogin = async (email: string) => {

        if (/[\u0000-\u001F\u007F]/.test(email)) {
            return undefined;
        }

        return await this.usuarioRepository.login(email);
    };

    /* Login: compara a senha */
    validarSenha = async (senha: string, senhaHash: string) => {
        return await bcrypt.compare(senha, senhaHash);
    };

    /* Login: gera os tokens e armazena a sessão */
    gerarTokens = async (usuario: UsuarioLogin) => {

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