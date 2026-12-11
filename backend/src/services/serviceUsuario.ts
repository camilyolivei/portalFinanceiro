import { repositoryCadastrarUsuario } from "../repositories/repositoryUsuario.js";
import bcrypt from 'bcrypt';
import type { Usuario } from "../interfaces/interfaceUsuario.js";
import { ErroValidacao } from '../utils/erros.js';
import { repositoryLerUsuarios } from "../repositories/repositoryUsuario.js";


function validarNome(nome: string) {

    if (typeof nome !== "string" || nome.trim().length === 0) {
        throw new ErroValidacao("Informe um nome válido.");
    }

    // Aceita letras, espaços, hífens e apóstrofos
    const nomeValido = /^[\p{L}]+(?:[ '-][\p{L}]+)*$/u.test(nome.trim());

    if (!nomeValido) {
        throw new ErroValidacao("O nome deve conter apenas letras, espaços, hífens ou apóstrofos.");
    }

    return nome.trim();
}
function validarCPF(cpf: string) {

    cpf = cpf.replace(/\D/g, '');

    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
        throw new ErroValidacao("Informe um CPF válido.");
    }

    let soma = 0;

    for (let i = 0; i < 9; i++) {
        soma += Number(cpf[i]) * (10 - i);
    }

    let resto = (soma * 10) % 11;
    let primeiroDigito = resto === 10 ? 0 : resto;

    if (primeiroDigito !== Number(cpf[9])) {
        throw new ErroValidacao("Informe um CPF válido.");
    }

    soma = 0;

    for (let i = 0; i < 10; i++) {
        soma += Number(cpf[i]) * (11 - i);
    }

    resto = (soma * 10) % 11;
    let segundoDigito = resto === 10 ? 0 : resto;

    if (segundoDigito !== Number(cpf[10])) {
        throw new ErroValidacao("Informe um CPF válido.");
    }

    return cpf;
}
function validarEmail(email: string) {

    email = email.trim();

    if (email.length === 0) {
        throw new ErroValidacao("Informe um e-mail.");
    }

    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!emailValido) {
        throw new ErroValidacao("Informe um e-mail válido.");
    }

    return email;
}
function validarSenha(password: string) {

   if(password.trim().length === 0){
    throw new ErroValidacao("Informe uma senha.");
   }
   if(password.length < 8){
    throw new ErroValidacao("A senha deve possuir no mínimo 8 caracteres")
   }
    const possuiMaiuscula = /[A-Z]/.test(password);
    const possuiMinuscula = /[a-z]/.test(password);
    const possuiNumero = /[0-9]/.test(password);
    const possuiEspecial = /[^a-zA-Z0-9]/.test(password);
   if(!possuiMaiuscula || !possuiMinuscula || !possuiEspecial || !possuiNumero){
    throw new ErroValidacao(
            "A senha deve conter letra maiúscula, minúscula, número e caractere especial."
        );
   }
   return password;
}
function validarDataNascimento(dataNascimento: string) {

    if (
        typeof dataNascimento !== "string" ||
        dataNascimento.trim().length === 0
    ) {
        throw new ErroValidacao("Informe sua data de nascimento.");
    }

    // Verifica o formato AAAA-MM-DD
    const formatoValido = /^\d{4}-\d{2}-\d{2}$/;

    if (!formatoValido.test(dataNascimento)) {
        throw new ErroValidacao("Informe uma data no formato AAAA-MM-DD.");
    }

    // Separa ano, mês e dia
    const ano = Number(dataNascimento.slice(0, 4));
    const mes = Number(dataNascimento.slice(5, 7));
    const dia = Number(dataNascimento.slice(8, 10));

    // Verifica se a data realmente existe
    const data = new Date(Date.UTC(ano, mes - 1, dia));

    if (
        data.getUTCFullYear() !== ano ||
        data.getUTCMonth() !== mes - 1 ||
        data.getUTCDate() !== dia
    ) {
        throw new ErroValidacao("Informe uma data de nascimento válida.");
    }

    // Obtém a data atual no fuso horário de São Paulo
    const hoje = new Date().toLocaleDateString("en-CA", {
        timeZone: "America/Sao_Paulo"
    });

    // Verifica se a data de nascimento não é futura
    if (dataNascimento > hoje) {
        throw new ErroValidacao("A data de nascimento não pode ser futura.");
    }

    return dataNascimento;
}
export async function serviceCadastrarUsuario(usuario:Usuario) {
    
    /*nome,cpf,email,password,data_nascimento*/
    if(
        !usuario.nome ||
        !usuario.cpf  ||
        !usuario.email||
        !usuario.password ||
        !usuario.data_nascimento
    ){
        throw new ErroValidacao('Preencha todos os campos.')
    }
    
    // Validação dos campos
    const nomeValidado = validarNome(usuario.nome);
    const cpfValidado = validarCPF(usuario.cpf);
    const emailValidado = validarEmail(usuario.email);
    const senhaValida = validarSenha(usuario.password);
    const dataNascimentoValida = validarDataNascimento(usuario.data_nascimento)

    // Vai criptografar a senha enviada pela requisição
    const senhaCriptografada = await bcrypt.hash(senhaValida,10)

    const serviceNovoUsuario:Usuario = {
        ...usuario,
        nome:nomeValidado,
        cpf:cpfValidado,
        email:emailValidado,
        password: senhaCriptografada,
        data_nascimento:dataNascimentoValida
    }
    return await repositoryCadastrarUsuario(serviceNovoUsuario)
}
export async function serviceLerUsuarios() {

    const usuarios = await repositoryLerUsuarios();

    return usuarios;
}