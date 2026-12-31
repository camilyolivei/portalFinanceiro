import "dotenv/config";
import pg from "pg";
import test, { after } from "node:test";
import assert from "node:assert/strict";
 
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
 
test("Excluir sem token", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    { method: "DELETE" },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 
const idsInvalidos = [
  { teste: "Excluir com ID em letras", id: "abc" },
  { teste: "Excluir com ID zero", id: "0" },
  { teste: "Excluir com ID negativo", id: "-1" },
  { teste: "Excluir ID maior que o limite do banco", id: "9999999999" },
];
 
for (const item of idsInvalidos) {
  test(item.teste, async () => {
    const resposta = await fetch(`http://localhost:3000/usuarios/${item.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, "Informe um ID válido.");
  });
}
 
const exclusoesProibidas = [
  { teste: "Excluir ID que não existe", id: 999999 },
  { teste: "Camily tenta excluir a conta do João", id: joao.usuario.id },
];
 
for (const item of exclusoesProibidas) {
  test(item.teste, async () => {
    const resposta = await fetch(`http://localhost:3000/usuarios/${item.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 403);
    assert.equal(
      dados.mensagem,
      "Você não tem permissão para excluir este usuário.",
    );
  });
}
 
test("Camily exclui a própria conta", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário deletado com sucesso!");
  assert.equal(dados.usuario.id, camily.usuario.id);
});
 
// Daqui para baixo, a conta da Camily não existe mais
 
test("Excluir de novo a mesma conta", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
test("Consultar a conta excluída", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    { headers: { Authorization: `Bearer ${camily.acessToken}` } },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
test("Listar com o token da conta excluída", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios", {
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token inválido ou expirado.");
});
 
test("Login com a conta excluída", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "E-mail ou senha incorretos.");
});
 
test("Renovar a sessão da conta excluída", async () => {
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
 
test("Cadastrar de novo com o mesmo CPF e e-mail", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(usuarios[0]),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 201);
  assert.equal(dados.mensagem, "Usuário cadastrado com sucesso!");
});
 