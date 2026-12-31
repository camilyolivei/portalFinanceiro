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
 
// Segundo login da Camily, como se fosse em outro aparelho
const outroAparelho = await entrar("camily.teste@example.com");
 
const logoutsInvalidos = [
  {
    teste: "Logout sem informar a sessão",
    corpo: {},
    mensagem: "Informe o ID da sessão.",
  },
  {
    teste: "Logout com a sessão em número",
    corpo: { idSessao: 123 },
    mensagem: "Informe o ID da sessão.",
  },
  {
    teste: "Logout com sessão que não existe",
    corpo: { idSessao: randomUUID() },
    mensagem: "Sessão não encontrada.",
  },
  {
    teste: "Camily faz logout com a sessão do João",
    corpo: { idSessao: joao.idSessao },
    mensagem: "Sessão não encontrada.",
  },
];
 
for (const item of logoutsInvalidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: JSON.stringify(item.corpo),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Conferir que a sessão do João continua ativa", async () => {
  const resposta = await fetch("http://localhost:3000/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: joao.usuario.id,
      idSessao: joao.idSessao,
      refreshToken: joao.refreshToken,
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Tokens renovados com sucesso!");
});
 
test("Logout sem corpo", async () => {
  const resposta = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Informe o ID da sessão.");
});
 
test("Logout com JSON incompleto", async () => {
  const resposta = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${camily.acessToken}`,
    },
    body: '{"idSessao":',
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "O JSON enviado é inválido.");
});
 
test("Logout sem token", async () => {
  const resposta = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idSessao: camily.idSessao }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 
test("Logout com token inválido", async () => {
  const resposta = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer abc.def.ghi",
    },
    body: JSON.stringify({ idSessao: camily.idSessao }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
const logouts = [
  { teste: "Logout da Camily", login: camily },
  { teste: "Logout do João", login: joao },
];
 
for (const item of logouts) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${item.login.acessToken}`,
      },
      body: JSON.stringify({ idSessao: item.login.idSessao }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Logout realizado com sucesso.");
  });
}
 
// Daqui para baixo, a Camily já saiu
 
test("Usar o token depois do logout", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios", {
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
test("Renovar a sessão depois do logout", async () => {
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
 
test("Repetir o logout", async () => {
  const resposta = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${camily.acessToken}`,
    },
    body: JSON.stringify({ idSessao: camily.idSessao }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
test("Usar a sessão aberta em outro aparelho depois do logout", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    { headers: { Authorization: `Bearer ${outroAparelho.acessToken}` } },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário consultado com sucesso!");
});
 
test("Renovar com o token antigo depois do logout com a sessão correta", async () => {
  const novo = await entrar("camily.teste@example.com");
 
  const logout = await fetch("http://localhost:3000/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${novo.acessToken}`,
    },
    body: JSON.stringify({ idSessao: novo.idSessao }),
  });
  assert.equal(logout.status, 200);
 
  const resposta = await fetch("http://localhost:3000/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: novo.usuario.id,
      idSessao: novo.idSessao,
      refreshToken: novo.refreshToken,
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(
    dados.mensagem,
    "Refresh Token inválido, expirado ou já utilizado.",
  );
});
 