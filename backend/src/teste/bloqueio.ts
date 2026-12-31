import "dotenv/config";
import pg from "pg";
import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { redis } from "../config/redis.js";
 
// Só estas contas são apagadas do banco
const emails = ["camily.teste@example.com", "joao.teste@example.com"];
 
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
];
 
async function entrar(email: string) {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email, password: "Senha#Forte123" }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
  return dados; // usuario, acessToken, refreshToken e idSessao
}
 
// Apaga, cadastra e faz login antes dos testes
await apagar();
after(apagar); // apaga depois dos testes
 
for (const usuario of usuarios) {
  await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(usuario),
  });
}
 
const camily = await entrar("camily.teste@example.com");
const joao = await entrar("joao.teste@example.com");
 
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
  for (const id of [camily.usuario.id, joao.usuario.id]) {
    await redis.del(`login:tentativas:falhas:usuario:${id}`);
    await redis.del(`login:tentativas:reservas:usuario:${id}`);
  }
}
 
beforeEach(zerarTentativas); // roda antes de cada teste
 
after(async () => {
  await zerarTentativas();
  redis.disconnect();
});
 
// Erra a senha várias vezes seguidas
async function errarSenha(email: string, vezes: number) {
  for (let i = 0; i < vezes; i++) {
    await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: "Errada#123" }),
    });
  }
}
 
// Primeiro erra a senha da conta errarCom, depois tenta com email e password
const bloqueios = [
  {
    teste: "Errar a senha pela quinta vez",
    erros: 4,
    errarCom: "joao.teste@example.com",
    email: "joao.teste@example.com",
    password: "Errada#123",
    status: 401,
    mensagem: "E-mail ou senha incorretos.",
  },
  {
    teste: "Tentar pela sexta vez",
    erros: 5,
    errarCom: "joao.teste@example.com",
    email: "joao.teste@example.com",
    password: "Errada#123",
    status: 429,
    mensagem: "Muitas tentativas. Tente novamente mais tarde.",
  },
  {
    teste: "Usar a senha certa durante o bloqueio",
    erros: 5,
    errarCom: "joao.teste@example.com",
    email: "joao.teste@example.com",
    password: "Senha#Forte123",
    status: 429,
    mensagem: "Muitas tentativas. Tente novamente mais tarde.",
  },
  {
    teste: "Entrar com outra conta do mesmo IP durante o bloqueio",
    erros: 5,
    errarCom: "joao.teste@example.com",
    email: "camily.teste@example.com",
    password: "Senha#Forte123",
    status: 429,
    mensagem: "Muitas tentativas. Tente novamente mais tarde.",
  },
  {
    teste: "Errar cinco vezes com um e-mail que não existe e tentar de novo",
    erros: 5,
    errarCom: "ninguem@example.com",
    email: "ninguem@example.com",
    password: "Errada#123",
    status: 429,
    mensagem: "Muitas tentativas. Tente novamente mais tarde.",
  },
];
 
for (const item of bloqueios) {
  test(item.teste, async () => {
    await errarSenha(item.errarCom, item.erros);
 
    const resposta = await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: item.email, password: item.password }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, item.status);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Trocar o IP pelo cabeçalho X-Forwarded-For durante o bloqueio", async () => {
  await errarSenha("joao.teste@example.com", 5);
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.9",
    },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 429);
  assert.equal(
    dados.mensagem,
    "Muitas tentativas. Tente novamente mais tarde.",
  );
});
 
test("Listar usuários durante o bloqueio de login", async () => {
  await errarSenha("joao.teste@example.com", 6);
 
  // Quem já estava logado continua usando a API
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    { headers: { Authorization: `Bearer ${camily.acessToken}` } },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário consultado com sucesso!");
});
 
test("Entrar depois que o bloqueio termina", async () => {
  await errarSenha("joao.teste@example.com", 5);
  const bloqueado = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  assert.equal(bloqueado.status, 429);
 
  // Faz os 15 minutos do bloqueio acabarem agora
  for (const ip of ["::1", "127.0.0.1", "::ffff:127.0.0.1"]) {
    await redis.pexpire(`login:tentativas:falhas:ip:${ip}`, 100);
  }
  await new Promise((pronto) => setTimeout(pronto, 1000));
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
});
 
test("Enviar login sem senha seis vezes e depois entrar", async () => {
  for (let i = 0; i < 6; i++) {
    await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "camily.teste@example.com" }),
    });
  }
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
});
 
test("Errar quatro vezes, entrar, errar mais quatro e entrar de novo", async () => {
  await errarSenha("camily.teste@example.com", 4);
  await entrar("camily.teste@example.com");
  await errarSenha("camily.teste@example.com", 4);
 
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
});
 
test("Enviar 30 senhas erradas ao mesmo tempo", async () => {
  const requisicoes = [];
 
  for (let i = 0; i < 30; i++) {
    requisicoes.push(
      fetch("http://localhost:3000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "joao.teste@example.com",
          password: "Errada#123",
        }),
      }),
    );
  }
 
  const respostas = await Promise.all(requisicoes);
  const recusadas = respostas.filter((resposta) => resposta.status === 401);
  const bloqueadas = respostas.filter((resposta) => resposta.status === 429);
 
  assert.equal(recusadas.length, 5);
  assert.equal(bloqueadas.length, 25);
});
 
test("Testar 20 senhas da conta do João entrando na própria conta a cada quatro", async () => {
  for (let i = 0; i < 4; i++) {
    await errarSenha("joao.teste@example.com", 4);
    await fetch("http://localhost:3000/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "camily.teste@example.com",
        password: "Senha#Forte123",
      }),
    });
  }
  await errarSenha("joao.teste@example.com", 3);
 
  // Esta é a senha número 20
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
 