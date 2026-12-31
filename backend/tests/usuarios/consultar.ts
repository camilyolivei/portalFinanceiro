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
 
const consultas = [
  {
    teste: "Camily consulta a própria conta",
    login: camily,
    email: "camily.teste@example.com",
    cpf: "73184620590",
  },
  {
    teste: "João consulta a própria conta",
    login: joao,
    email: "joao.teste@example.com",
    cpf: "28461953746",
  },
];
 
for (const item of consultas) {
  test(item.teste, async () => {
    const resposta = await fetch(
      `http://localhost:3000/usuarios/${item.login.usuario.id}`,
      { headers: { Authorization: `Bearer ${item.login.acessToken}` } },
    );
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Usuário consultado com sucesso!");
    assert.equal(dados.usuario.email, item.email);
    assert.equal(dados.usuario.cpf, item.cpf);
  });
}
 
const consultasProibidas = [
  {
    teste: "Camily tenta consultar o João",
    id: joao.usuario.id,
    token: camily.acessToken,
  },
  {
    teste: "João tenta consultar a Camily",
    id: camily.usuario.id,
    token: joao.acessToken,
  },
  {
    teste: "Consultar ID que não existe",
    id: 999999,
    token: camily.acessToken,
  },
];
 
for (const item of consultasProibidas) {
  test(item.teste, async () => {
    const resposta = await fetch(`http://localhost:3000/usuarios/${item.id}`, {
      headers: { Authorization: `Bearer ${item.token}` },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 403);
    assert.equal(
      dados.mensagem,
      "Você não tem permissão para consultar este usuário.",
    );
  });
}
 
const idsInvalidos = [
  { teste: "Consultar com ID em letras", id: "abc" },
  { teste: "Consultar com ID zero", id: "0" },
  { teste: "Consultar com ID negativo", id: "-1" },
  { teste: "Consultar com ID decimal", id: "1.5" },
  { teste: "Consultar com SQL no ID", id: "1%20OR%201=1" },
  { teste: "Consultar com endereço malformado", id: "%ZZ" },
];
 
for (const item of idsInvalidos) {
  test(item.teste, async () => {
    const resposta = await fetch(`http://localhost:3000/usuarios/${item.id}`, {
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, "Informe um ID válido.");
  });
}
 
test("Consultar sem token", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 