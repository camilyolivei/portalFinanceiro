import type { Request, Response } from 'express';
import { serviceCadastrarUsuario } from '../services/serviceUsuario.js';
import { formatarData } from '../utils/formatarData.js';
import { ErroValidacao, ErroConflito } from '../utils/erros.js';
import { serviceLerUsuarios } from '../services/serviceUsuario.js';

function validarCorpoUsuario(body:any) {

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new ErroValidacao("Dados da requisição inválidos.");
    }

    if (
        typeof body.nome !== "string" ||
        typeof body.cpf !== "string" ||
        typeof body.email !== "string" ||
        typeof body.password !== "string" ||
        typeof body.data_nascimento !== "string"
    ) {
        throw new ErroValidacao("Todos os campos devem ser preenchidos corretamente.");
    }

    return body;
}

export async function controllerCadastrarUsuario(
    req: Request,
    res: Response
) {
    try {
        const dados = validarCorpoUsuario(req.body);

        const usuario = await serviceCadastrarUsuario(dados);

        const { password, ...usuarioSemSenha } = usuario;

        return res.status(201).json({
            mensagem: 'Usuário cadastrado com sucesso!',
            dados: {
                ...usuarioSemSenha,
                data_criacao: formatarData(usuario.data_criacao)
            }
        });

    } catch (error) {
        console.log(error);

        if (error instanceof ErroValidacao) {
            return res.status(400).json({
                mensagem: error.message
            });
        }

        if (error instanceof ErroConflito) {
            return res.status(409).json({
                mensagem: error.message
            });
        }

        return res.status(500).json({
            mensagem: 'Erro interno ao cadastrar usuário.'
        });
    }
}
export async function controllerLerUsuarios(req: Request, res: Response) {
    try {
        const usuarios = await serviceLerUsuarios();

        const dados = usuarios.map(({ data_criacao, ...usuario }) => ({
            ...usuario,
            data_criacao: formatarData(data_criacao)
        }));

        return res.status(200).json({
            mensagem: 'Usuários consultados com sucesso!',
            dados
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro interno ao consultar usuários.'
        });
    }
}
