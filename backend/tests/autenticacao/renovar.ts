import "dotenv/config";
import pg from "pg";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
 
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
 
// randomUUID() inventa um código no mesmo formato dos códigos da API
const renovacoesInvalidas = [
  {
    teste: "Renovar a sessão da Camily com o ID do João",
    corpo: {
      id: joao.usuario.id,
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Refresh Token inválido, expirado ou já utilizado.",
  },
  {
    teste: "Renovar com a sessão do João",
    corpo: {
      id: camily.usuario.id,
      idSessao: joao.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Refresh Token inválido, expirado ou já utilizado.",
  },
  {
    teste: "Renovar com refresh token inventado",
    corpo: {
      id: camily.usuario.id,
      idSessao: camily.idSessao,
      refreshToken: randomUUID(),
    },
    mensagem: "Refresh Token inválido, expirado ou já utilizado.",
  },
  {
    teste: "Renovar com sessão inventada",
    corpo: {
      id: camily.usuario.id,
      idSessao: randomUUID(),
      refreshToken: camily.refreshToken,
    },
    mensagem: "Refresh Token inválido, expirado ou já utilizado.",
  },
  {
    teste: "Renovar usando o access token",
    corpo: {
      id: camily.usuario.id,
      idSessao: camily.idSessao,
      refreshToken: camily.acessToken,
    },
    mensagem: "Refresh Token inválido, expirado ou já utilizado.",
  },
  {
    teste: "Renovar com ID em texto",
    corpo: {
      id: String(camily.usuario.id),
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar com ID zero",
    corpo: {
      id: 0,
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar com ID negativo",
    corpo: {
      id: -1,
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar com ID decimal",
    corpo: {
      id: 1.5,
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar só com o ID",
    corpo: { id: camily.usuario.id },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar sem o ID",
    corpo: { idSessao: camily.idSessao, refreshToken: camily.refreshToken },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar sem a sessão",
    corpo: { id: camily.usuario.id, refreshToken: camily.refreshToken },
    mensagem: "Dados para renovação inválidos.",
  },
  {
    teste: "Renovar com refresh token vazio",
    corpo: {
      id: camily.usuario.id,
      idSessao: camily.idSessao,
      refreshToken: "",
    },
    mensagem: "Dados para renovação inválidos.",
  },
];
 
for (const item of renovacoesInvalidas) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.corpo),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 401);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Renovar sem corpo", async () => {
  const resposta = await fetch("http://localhost:3000/refresh", {
    method: "POST",
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Dados para renovação inválidos.");
});
 
test("Renovar com JSON incompleto", async () => {
  const resposta = await fetch("http://localhost:3000/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"id":',
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "O JSON enviado é inválido.");
});
 
const renovacoesValidas = [
  { teste: "Renovar os tokens da Camily", login: camily },
  { teste: "Renovar os tokens do João", login: joao },
];
 
for (const item of renovacoesValidas) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.login.usuario.id,
        idSessao: item.login.idSessao,
        refreshToken: item.login.refreshToken,
      }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Tokens renovados com sucesso!");
    assert.equal(typeof dados.tokens.token, "string");
    assert.equal(typeof dados.tokens.refreshToken, "string");
  });
}
 
test("Renovar com refresh token já usado", async () => {
  // Este refresh token já foi usado no teste "Renovar os tokens da Camily"
  const resposta = await fetch("http://localhost:3000/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: camily.usuario.id,
      idSessao: camily.idSessao,
      refreshToken: camily.refreshToken,
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(
    dados.mensagem,
    "Refresh Token inválido, expirado ou já utilizado.",
  );
});
 
test("Renovar 5 vezes ao mesmo tempo com o mesmo refresh token", async () => {
  const novo = await entrar("camily.teste@example.com");
  const requisicoes = [];
 
  for (let i = 0; i < 5; i++) {
    requisicoes.push(
      fetch("http://localhost:3000/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: novo.usuario.id,
          idSessao: novo.idSessao,
          refreshToken: novo.refreshToken,
        }),
      }),
    );
  }
 
  const respostas = await Promise.all(requisicoes);
  const status = respostas.map((resposta) => resposta.status).sort();
 
  // Só uma pode dar certo
  assert.deepEqual(status, [200, 401, 401, 401, 401]);
});
 