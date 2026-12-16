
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

            return res.status(500).json({
                mensagem: 'Erro interno ao cadastrar usuário.'
            });
        }
    };

    lerUsuarios = async (req: Request, res: Response) => {
        try {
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
            const {id} = req.params
            const usuario = await this.usuarioService.lerUmUsuario(Number(id))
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
                mensagem: 'Erro interno ao consultar usuários.'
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
    atualizarUsuario = async (req:Request,res:Response)=>{
        try{
            const id: number = Number(req.params.id);
            const { nome, email, cpf, data_nascimento } = req.body;

             if (!Number.isInteger(id) || id <= 0){
                throw new ErroValidacao('Informe um id valido');
            }

            const usuario = await this.usuarioService.atualizaUsuario(id,nome,email,cpf,data_nascimento)
            return res.status(200).json({
                usuario:usuario
            })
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
    deletarUsuario = async(req:Request,res:Response)=>{
        try{
        const id:number = Number(req.params.id)
        if(!Number.isInteger(id) || id <= 0){
            throw new  ErroValidacao('Informe um id valido');
        }
        const usuario = await this.usuarioService.deletarUsuario(id)

        return res.status(200).json({
            mensagem: 'Usuário deletado com sucesso!',
            usuario:usuario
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
                mensagem: 'Erro interno ao deletar usuário.'
            });
        }
    }
    login = async (req:Request,res:Response)=>{
        try{
            const {email,password} = req.body;
            if (typeof email !== 'string' || email.trim().length === 0) {
                throw new ErroValidacao('E-mail inválido.');
            }
            if(typeof password !== 'string' || password.trim().length === 0){
                throw new ErroValidacao('Senha inválida.');
            }
            const usuario = await this.usuarioService.login(email,password)
            res.status(200).json({
                usuario:usuario
            })
        }
        catch (error) {
            console.error(error);

             if (error instanceof ErroNaoEncontrado) {
                return res.status(401).json({
                    mensagem: error.message
                });
            }

            if (error instanceof ErroValidacao) {
                return res.status(400).json({
                    mensagem: error.message
                });
            }

            return res.status(500).json({
                mensagem: 'Erro interno ao realizar login.'
            });
        }

    }
    refresh = async (req:Request,res:Response)=>{
        try{
            const { id, idSessao, refreshToken } = req.body;
            // Validar os dados recebidos
            if (
                !Number.isSafeInteger(id) ||
                id <= 0 ||
                typeof idSessao !== 'string' ||
                typeof refreshToken !== 'string' ||
                !idSessao.trim() ||
                !refreshToken.trim()
            ) {
                return res.status(400).json({
                    mensagem: 'Dados para renovação inválidos.'
                });
            }
            const tokens = await this.usuarioService.renovarAcessToken(
            id,
            idSessao,
            refreshToken
            )
            return res.status(200).json({
                mensagem: 'Tokens renovados com sucesso!',
                tokens
            });
        }catch (error) {

        if (error instanceof ErroValidacao) {
            return res.status(401).json({
                mensagem: error.message
            });
        }

        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro interno ao renovar tokens.'
        });
     }

    }
}
