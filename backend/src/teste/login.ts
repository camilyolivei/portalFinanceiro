import "dotenv/config";
import pg from "pg";
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { redis } from "../config/redis.js";
 
// Só estas contas são apagadas do banco
const emails = [
  "camily.teste@example.com",
  "joao.teste@example.com",
  "luiz.teste@example.com",
  "longa.teste@example.com",
];
 
async function apagar() {
  const db = new pg.Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  });
  await db.connect();
  await db.query("DELETE FROM usuario WHERE LOWER(email) = ANY($1)", [emails]);
  await db.end();
}
 
const usuarios = [
  {
    nome: "Camily teste",
    cpf: "73184620590",
    email: "camily.teste@example.com",
    password: "Senha#Forte123",
    data_nascimento: "1990-05-20",
  },
  {
    nome: "João Teste",
    cpf: "28461953746",
    email: "joao.teste@example.com",
    password: "Senha#Forte123",
    data_nascimento: "1985-10-02",
  },
  {
    nome: "Luiz Teste",
    cpf: "12345678909",
    email: "luiz.teste@example.com",
    password: "Senha#Forte123",
    data_nascimento: "1995-03-15",
  },
];
 
// Espera a conexão com o Redis
if (redis.status !== "ready") {
  await new Promise((pronto) => redis.once("ready", pronto));
}
 
// A API bloqueia o login depois de 5 erros. Aqui os erros deste computador
// são apagados do Redis, para um teste não bloquear o outro.
async function zerarTentativas() {
  for (const ip of ["::1", "127.0.0.1", "::ffff:127.0.0.1"]) {
    await redis.del(`login:tentativas:falhas:ip:${ip}`);
    await redis.del(`login:tentativas:reservas:ip:${ip}`);
  }
}
 
before(async () => {
  await apagar();
 
  for (const usuario of usuarios) {
    await fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(usuario),
    });
  }
});
beforeEach(zerarTentativas); // roda antes de cada teste
after(apagar); // apaga depois dos testes
 
after(async () => {
  await zerarTentativas();
  redis.disconnect();
});
 
for (const usuario of usuarios) {
  test(`Login usuário(a): ${usuario.nome}`, async () => {
    const resposta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(usuario),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Login realizado com sucesso!");
    assert.equal(dados.usuario.nome, usuario.nome);
  });
}
 
const loginsValidos = [
  {
    teste: "Login com e-mail em maiúsculas",
    email: "CAMILY.TESTE@EXAMPLE.COM",
    password: "Senha#Forte123",
  },
  {
    teste: "Login com espaços em volta do e-mail",
    email: "  camily.teste@example.com  ",
    password: "Senha#Forte123",
  },
];
 
for (const item of loginsValidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: item.email, password: item.password }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Login realizado com sucesso!");
  });
}
 
const loginsErrados = [
  {
    teste: "Login com senha errada",
    email: "camily.teste@example.com",
    password: "Errada#123",
  },
  {
    teste: "Login com a senha toda em minúsculas",
    email: "camily.teste@example.com",
    password: "senha#forte123",
  },
  {
    teste: "Login com espaço no fim da senha",
    email: "camily.teste@example.com",
    password: "Senha#Forte123 ",
  },
  {
    teste: "Login com e-mail não cadastrado",
    email: "ninguem@example.com",
    password: "Senha#Forte123",
  },
  {
    teste: "Login com SQL no e-mail",
    email: "' OR 1=1 --",
    password: "Senha#Forte123",
  },
  {
    teste: "Login com caractere nulo no e-mail",
    email: "nulo\u0000@example.com",
    password: "Senha#Forte123",
  },
];
 
for (const item of loginsErrados) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: item.email, password: item.password }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 401);
    assert.equal(dados.mensagem, "E-mail ou senha incorretos.");
  });
}
 
const loginsInvalidos = [
  {
    teste: "Login sem e-mail",
    email: undefined,
    password: "Senha#Forte123",
    mensagem: "E-mail inválido.",
  },
  {
    teste: "Login sem senha",
    email: "camily.teste@example.com",
    password: undefined,
    mensagem: "Senha inválida.",
  },
  {
    teste: "Login com e-mail vazio",
    email: "",
    password: "Senha#Forte123",
    mensagem: "E-mail inválido.",
  },
  {
    teste: "Login com senha vazia",
    email: "camily.teste@example.com",
    password: "",
    mensagem: "Senha inválida.",
  },
  {
    teste: "Login com e-mail em número",
    email: 123,
    password: "Senha#Forte123",
    mensagem: "E-mail inválido.",
  },
  {
    teste: "Login com objeto no lugar da senha",
    email: "camily.teste@example.com",
    password: { $ne: null },
    mensagem: "Senha inválida.",
  },
];
 
for (const item of loginsInvalidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: item.email, password: item.password }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Login com corpo vazio", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "E-mail inválido.");
});
 
test("Login sem corpo", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "E-mail inválido.");
});
 
test("Login enviando texto em vez de JSON", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(usuarios[0]),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "E-mail inválido.");
});
 
test("Login com JSON incompleto", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email":',
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "O JSON enviado é inválido.");
});
 
test("Login com o final errado em uma senha de mais de 72 caracteres", async () => {
  const senhaLonga = "Aa1#" + "x".repeat(68);
 
  // A API recusa o cadastro com uma senha tão longa
  const cadastro = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...usuarios[0],
      cpf: "70712481095",
      email: "longa.teste@example.com",
      password: senhaLonga + "FinalCerto",
    }),
  });
  assert.equal(cadastro.status, 400);
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "longa.teste@example.com",
      password: senhaLonga + "FinalErrado",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "E-mail ou senha incorretos.");
});
 
test("Errar a senha 30 vezes seguidas", async () => {
  for (let i = 0; i < 29; i++) {
    await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "joao.teste@example.com",
        password: "Errada#123",
      }),
    });
  }
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "joao.teste@example.com",
      password: "Errada#123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 429);
  assert.equal(
    dados.mensagem,
    "Muitas tentativas. Tente novamente mais tarde.",
  );
});
 