import type { Request, Response } from 'express';
import { UsuarioService } from '../services/usuarioService.js';
import { formatarData } from '../utils/formatarData.js';
import { ErroValidacao, ErroConflito, ErroNaoEncontrado } from '../utils/erros.js';


export class UsuarioController {
    private usuarioService = new UsuarioService();

    private validarCorpoUsuario(body: any) {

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

    cadastrar = async (req: Request, res: Response) => {
        try {
            const dados = this.validarCorpoUsuario(req.body);

            const usuario = await this.usuarioService.cadastrar(dados);


            return res.status(201).json({
                mensagem: 'Usuário cadastrado com sucesso!',
                dados: {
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
            if (
                typeof error === 'object' &&
                error !== null &&
                'type' in error &&
                error.type === 'entity.too.large'
            ) {
                return res.status(413).json({
                    mensagem: 'O corpo da requisição é grande demais.'
                });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao cadastrar usuário.'
            });
        }
    };

    lerUsuarios = async (req: Request, res: Response) => {
        try {
             const id: number = Number(req.params.id);
             if(!id){
                return res.status(404).json({
                    message:"Id não existe pode ter sido excluido"
                })
             }
            const usuarios = await this.usuarioService.lerUsuarios();
            

            const todosUsuarios = usuarios.map(({ data_criacao, ...usuario }) => ({
                ...usuario,
                data_criacao: formatarData(data_criacao)
            }));

            return res.status(200).json({
                mensagem: 'Usuários consultados com sucesso!',
                todosUsuarios:todosUsuarios
            });

        } catch (error) {
            console.error(error);

            return res.status(500).json({
                mensagem: 'Erro interno ao consultar usuários.'
            });
        }
    };

    lerUmUsuario = async(req:Request,res:Response)=>{
        try{
            const id: number = Number(req.params.id);
            const usuarioId: number = res.locals.usuarioId;

            if (!Number.isInteger(id) || id <= 0) {
                throw new ErroValidacao('Informe um ID válido.');
            }
            
            if (id !== usuarioId) {
                return res.status(403).json({
                    mensagem: 'Você não tem permissão para consultar este usuário.'
                });
            }

            const usuario = await this.usuarioService.lerUmUsuario(id)
            return res.status(200).json({
                mensagem: 'Usuário consultado com sucesso!',
                usuario: {
                    ...usuario,
                    data_criacao: formatarData(usuario.data_criacao)
                }
            });
            }
        catch (error) {
            console.error(error);

             if (error instanceof ErroNaoEncontrado) {
                return res.status(404).json({
                    mensagem: error.message
                });
            }

            if (error instanceof ErroValidacao) {
                return res.status(400).json({
                    mensagem: error.message
                });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao consultar usuário'
            });
        }
    }
    buscarUsuariosPorNome = async (req:Request,res:Response)=>{
        try{
            const { nome } = req.query;

            if (typeof nome !== 'string') {
                throw new ErroValidacao('Informe um único nome para a busca.');
            }

            const usuarios = await this.usuarioService.buscarUsuariosPorNome(nome);

            return res.status(200).json({
                mensagem: 'Usuários encontrados com sucesso!',
                usuarios:usuarios
            });

        }
        catch (error) {
            console.error(error);

             if (error instanceof ErroNaoEncontrado) {
                return res.status(404).json({
                    mensagem: error.message
                });
            }

            if (error instanceof ErroValidacao) {
                return res.status(400).json({
                    mensagem: error.message
                });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao consultar usuário.'
            });
        }
        
    }
    atualizarUsuario = async (req: Request, res: Response) => {
        try {
            const id: number = Number(req.params.id);
            const usuarioId: number = res.locals.usuarioId;
            const { nome, email, cpf, data_nascimento } = req.body ?? {};

            if (!Number.isSafeInteger(id) || id <= 0) {
                throw new ErroValidacao('Informe um ID válido.');
            }

            if (id > 2147483647) {
                throw new ErroNaoEncontrado('Usuário não encontrado.');
            }

            if (id !== usuarioId) {
                return res.status(403).json({
                    mensagem: 'Você não tem permissão para atualizar este usuário.'
                });
            }
           

            const usuario = await this.usuarioService.atualizaUsuario(
                id,
                nome,
                email,
                cpf,
                data_nascimento
            );

            return res.status(200).json({
                mensagem: 'Usuário atualizado com sucesso!',
                usuario
            });

        } catch (error) {
            console.error(error);

            if (error instanceof ErroValidacao) {
                return res.status(400).json({ mensagem: error.message });
            }

            if (error instanceof ErroNaoEncontrado) {
                return res.status(404).json({ mensagem: error.message });
            }

            if (error instanceof ErroConflito) {
                return res.status(409).json({ mensagem: error.message });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao atualizar usuário.'
            });
        }
    };
    deletarUsuario = async (req: Request, res: Response) => {
        try {
            const id: number = Number(req.params.id);
            const usuarioId: number = res.locals.usuarioId;

            if (!Number.isSafeInteger(id) || id <= 0) {
                throw new ErroValidacao('Informe um ID válido.');
            }
            if (id !== usuarioId) {
                return res.status(403).json({
                    mensagem: 'Você não tem permissão para excluir este usuário.'
                });
            }

            const usuario = await this.usuarioService.deletarUsuario(id);

            return res.status(200).json({
                mensagem: 'Usuário deletado com sucesso!',
                usuario: usuario
            });

        } catch (error) {
            console.error(error);

            if (error instanceof ErroValidacao) {
                return res.status(400).json({ mensagem: error.message });
            }

            if (error instanceof ErroNaoEncontrado) {
                return res.status(404).json({ mensagem: error.message });
            }

            if (error instanceof ErroConflito) {
                return res.status(409).json({ mensagem: error.message });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao deletar usuário.'
            });
        }
    }; 
}
