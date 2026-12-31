import "dotenv/config";
import pg from "pg";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { app } from "../app.js";
import { pool } from "../config/database.js";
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
 
// Este arquivo liga uma cópia da API na porta 3001 e corta só as conexões dela.
// O seu Redis, o seu PostgreSQL e o npm run dev continuam funcionando.
 
// Espera a conexão com o Redis
if (redis.status !== "ready") {
  await new Promise((pronto) => redis.once("ready", pronto));
}
 
const servidor = app.listen(3001);
 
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
 
after(async () => {
  servidor.close();
  servidor.closeAllConnections();
  redis.disconnect();
  await pool.end();
});
 
async function desligarRedis() {
  redis.disconnect();
  await new Promise((pronto) => setTimeout(pronto, 500));
}
 
async function ligarRedis() {
  await redis.connect();
}
 
// Fecha a conexão da cópia da API com o banco, como em um reinício do PostgreSQL
async function reiniciarPostgres() {
  try {
    await pool.query("SELECT pg_terminate_backend(pg_backend_pid())");
  } catch {
    // O erro é esperado, porque a própria conexão foi fechada
  }
}
 
test("Listar com o Redis desligado", async () => {
  await desligarRedis();
  const resposta = await fetch("http://localhost:3001/usuarios", {
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  await ligarRedis();
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 503);
  assert.equal(dados.mensagem, "Serviço temporariamente indisponível.");
});
 
test("Listar depois que o Redis volta", async () => {
  await desligarRedis();
  await ligarRedis();
 
  const resposta = await fetch("http://localhost:3001/usuarios", {
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuários consultados com sucesso!");
});
 
test("Listar depois que o PostgreSQL reinicia", async () => {
  await reiniciarPostgres();
 
  const resposta = await fetch("http://localhost:3001/usuarios", {
    headers: { Authorization: `Bearer ${camily.acessToken}` },
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuários consultados com sucesso!");
});
 
test("Login com o Redis desligado", async () => {
  await desligarRedis();
  const resposta = await fetch("http://localhost:3001/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
    }),
  });
  await ligarRedis();
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 503);
  assert.equal(dados.mensagem, "Serviço temporariamente indisponível.");
});
 