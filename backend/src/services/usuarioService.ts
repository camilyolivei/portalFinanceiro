import bcrypt from 'bcrypt';
import type { Usuario } from "../interfaces/usuarioInterface.js";
import { ErroConflito, ErroNaoEncontrado, ErroValidacao } from '../utils/erros.js';
import { UsuarioRepository } from '../repositories/usuarioRepository.js';
import { TokenService } from '../utils/TokenService.js';

export class UsuarioService{

    private usuarioRepository = new UsuarioRepository();


   private validarId(id: number) {
    if (!Number.isInteger(id) || id <= 0) {
        throw new ErroValidacao('ID do usuário inválido.');
    }

    return id;
    }


    private validarNome(nome: string) {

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
    private validarCPF(cpf: string) {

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
    private validarEmail(email: string) {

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
    private validarSenha(password: string) {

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
    private validarDataNascimento(dataNascimento: string) {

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

    /* Cadastrar Usuário */
    cadastrar = async (usuario:Usuario)=> {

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
    const nomeValidado = this.validarNome(usuario.nome);
    const cpfValidado = this.validarCPF(usuario.cpf);
    const emailValidado = this.validarEmail(usuario.email);
    const senhaValida = this.validarSenha(usuario.password);
    const dataNascimentoValida = this.validarDataNascimento(usuario.data_nascimento)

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
    return await this.usuarioRepository.cadastrar(serviceNovoUsuario)
    }

    /* Ler/Visualizar Usuários */

    lerUsuarios = async ()=> {

        const usuarios = await this.usuarioRepository.lerUsuarios();

        return usuarios;
    }

    /* Ler 1 Usuário */
    lerUmUsuario = async(id:number)=>{

        const idValido = this.validarId(id)

        const usuario = await this.usuarioRepository.lerUmUsuario(idValido);

        return usuario;
    }

    /* Buscar usuário pelo nome */
    buscarUsuariosPorNome = async (nome:string)=>{
        const nomeValido = this.validarNome(nome);

        const usuario = await this.usuarioRepository.buscarUsuariosPorNome(nomeValido);
        return usuario
    }
    /* Atualizar campos do usuário */
    atualizaUsuario = async(id: number,
    nome?: string,
    email?: string,
    cpf?: string,
    data_nascimento?: string)=>{
        this.validarId(id);

        if(nome !== undefined){
            this.validarNome(nome)
        }
        if(cpf !== undefined){
            this.validarCPF(cpf)
        }
        if(email !== undefined){
            this.validarEmail(email)
        }
        if(data_nascimento !== undefined){
            this.validarDataNascimento(data_nascimento)
        }

        const usuario = this.usuarioRepository.atualizarUsuario(id,nome,email,cpf,data_nascimento)
        return usuario
    }
    /* Deletar Usuário */
    deletarUsuario = async(id:number)=>{
        const idValido = this.validarId(id)
        const usuario = await this.usuarioRepository.deletarUsuario(idValido)
        if (!usuario) {
        throw new ErroNaoEncontrado('Usuário não encontrado.');
        }
        return usuario
    }
    /* Fazer login do usuário */
    login = async (email: string, senhaDigitadaUsuario: string) => {

        this.validarEmail(email);

        const usuario = await this.usuarioRepository.login(email);

        if (!usuario) {
            throw new ErroNaoEncontrado('E-mail ou senha incorretos.');
        }

        const senhaValida = await bcrypt.compare(
            senhaDigitadaUsuario,
            usuario.password
        );

        if (!senhaValida) {
            throw new ErroNaoEncontrado('E-mail ou senha incorretos.');
        }

        const tokenService = new TokenService();
        /* Gerar Acess Token */
        const acessToken = tokenService.gerarAcessToken(usuario.id);

        /* Gera Reflesh Token */
        const { refreshToken, idSessao } = tokenService.gerarRefreshToken();

        await tokenService.armazenarRefreshToken(
            usuario.id,
            refreshToken,
            idSessao
        );

        return {
            usuario: usuario,
            acessToken: acessToken.token,
            refreshToken,
            idSessao
        };
    };
    renovarAcessToken = async (
        id: number,
        idSessao: string,
        refreshToken: string
    )=>{
        const tokenService = new TokenService();

        return await tokenService.renovarAcessToken(
            id,
            idSessao,
            refreshToken
        );
        
    }
}