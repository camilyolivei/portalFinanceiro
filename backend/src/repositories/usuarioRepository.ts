import { pool } from '../config/database.js';
import type { Usuario } from '../interfaces/usuarioInterface.js';
import { ErroConflito } from '../utils/erros.js';
import { ErroNaoEncontrado } from '../utils/erros.js';


export class UsuarioRepository{

    cadastrar = async (usuario: Usuario)=> {

        const { nome, cpf, email, password, data_nascimento } = usuario;

        try {
            const resultado = await pool.query(`
                INSERT INTO usuario(nome, cpf, email, password, data_nascimento)
                VALUES($1, $2, $3, $4, $5)
                RETURNING id, nome, cpf, email, data_nascimento, data_criacao
            `, [nome, cpf, email, password, data_nascimento]);

            return resultado.rows[0];

        } catch (error: any) {

            if (error.code === '23505') {
                if (error.constraint?.includes('cpf')) {
                    throw new ErroConflito('CPF já cadastrado.');
                }

                if (error.constraint?.includes('email')) {
                    throw new ErroConflito('E-mail já cadastrado.');
                }

                throw new ErroConflito('Já existe um cadastro com esses dados.');
            }

            throw error;
        }
    }
    lerUsuarios = async () => {
        const resultado = await pool.query(`
            SELECT id, nome, cpf, email, data_nascimento, data_criacao FROM usuario
            ORDER BY nome
        `);
        return resultado.rows;
    }
    lerUmUsuario = async (id:number)=>{
        
        const resultado = await pool.query(`
        SELECT id,nome, cpf, email, data_nascimento, data_criacao FROM usuario
        WHERE id = $1
        `,[id])
        
        if (resultado.rows.length === 0) {
        throw new ErroNaoEncontrado(`Usuário com ID ${id} não encontrado.`);

        }
        return resultado.rows[0];
    }
    buscarUsuariosPorNome = async (nome: string) => {
        const resultado = await pool.query(`
            SELECT id, nome, cpf, email, data_nascimento, data_criacao
            FROM usuario
            WHERE nome ILIKE $1
            ORDER BY nome
        `, [`%${nome}%`]);

        return resultado.rows;
    }
    
    atualizarUsuario = async (
        id: number,
        nome?: string,
        email?: string,
        cpf?: string,
        data_nascimento?: string
    ) => {
        try {
            const resultado = await pool.query(`
                UPDATE usuario
                SET
                    nome = COALESCE($1, nome),
                    email = COALESCE($2, email),
                    cpf = COALESCE($3, cpf),
                    data_nascimento = COALESCE($4, data_nascimento)
                WHERE id = $5
                RETURNING *
            `, [nome, email, cpf, data_nascimento, id]);

            if (resultado.rows.length === 0) {
                throw new ErroNaoEncontrado('Usuário não encontrado.');
            }

            return resultado.rows[0];

        } catch (error: any) {
            if (error.code === '23505') {
                if (error.constraint?.includes('cpf')) {
                    throw new ErroConflito('CPF já cadastrado.');
                }

                if (error.constraint?.includes('email')) {
                    throw new ErroConflito('E-mail já cadastrado.');
                }

                throw new ErroConflito('Já existe um cadastro com esses dados.');
            }

            throw error;
        }
    }
    deletarUsuario = async (id:number)=>{
        const resultado = await pool.query(`
            DELETE FROM usuario
            WHERE id = $1
            RETURNING id, nome, email
            `,[id])
        return resultado.rows[0]
    }

    login = async (email: string) => {
        const resultado = await pool.query(`
            SELECT id, nome, email, password FROM usuario
            WHERE LOWER(email) = LOWER($1)
        `, [email.trim()]);

        return resultado.rows[0];
}
}