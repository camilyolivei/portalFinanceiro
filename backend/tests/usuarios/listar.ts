import "dotenv/config";
import pg from "pg";
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
 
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
 
const listagens = [
  { teste: "Listar com o token da Camily", token: camily.acessToken },
  { teste: "Listar com o token do João", token: joao.acessToken },
];
 
for (const item of listagens) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/usuarios", {
      headers: { Authorization: `Bearer ${item.token}` },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Usuários consultados com sucesso!");
 
    // O seu banco pode ter outras contas, então procura só as duas do teste
    const nomes = dados.todosUsuarios.map((usuario: any) => usuario.nome);
    assert.ok(nomes.includes("Camily teste"));
    assert.ok(nomes.includes("João Teste"));
  });
}
 
test("Listar sem token", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios");
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 
// Tokens falsos, feitos para a API recusar
const segredo = process.env.JWT_SECRET!;
const id = String(camily.usuario.id);
 
const expirado = jwt.sign({}, segredo, {
  subject: id,
  jwtid: randomUUID(),
  expiresIn: -60,
});
const outraChave = jwt.sign({}, "outra-chave-que-nao-e-a-da-api-123456", {
  subject: id,
  jwtid: randomUUID(),
  expiresIn: "15m",
});
const semAssinatura = jwt.sign({}, "", {
  algorithm: "none",
  subject: id,
  jwtid: randomUUID(),
  expiresIn: "15m",
});
const semJti = jwt.sign({}, segredo, { subject: id, expiresIn: "15m" });
 
// O token tem três partes separadas por ponto: cabeçalho, dados e assinatura
const [cabecalho, conteudo, assinatura] = camily.acessToken.split(".");
const assinaturaAlterada = `${cabecalho}.${conteudo}.12345${assinatura.slice(5)}`;
 
const dadosDoJoao: any = jwt.decode(camily.acessToken);
dadosDoJoao.sub = String(joao.usuario.id);
const conteudoDoJoao = Buffer.from(JSON.stringify(dadosDoJoao)).toString(
  "base64url",
);
const idTrocado = `${cabecalho}.${conteudoDoJoao}.${assinatura}`;
 
const tokensRecusados = [
  {
    teste: "Listar com formato de token errado",
    authorization: "Token abc",
    mensagem: "Formato de token inválido.",
  },
  {
    teste: "Listar com o token sem a palavra Bearer",
    authorization: camily.acessToken,
    mensagem: "Formato de token inválido.",
  },
  {
    teste: "Listar com autenticação Basic",
    authorization: "Basic Y2FtaWx5OnNlbmhh",
    mensagem: "Formato de token inválido.",
  },
  {
    teste: "Listar com token inválido",
    authorization: "Bearer abc.def.ghi",
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com token expirado",
    authorization: `Bearer ${expirado}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com a assinatura do token alterada",
    authorization: `Bearer ${assinaturaAlterada}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com o token da Camily alterado para o ID do João",
    authorization: `Bearer ${idTrocado}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com token assinado por outra chave",
    authorization: `Bearer ${outraChave}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com token sem assinatura (alg none)",
    authorization: `Bearer ${semAssinatura}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar com token sem identificador (jti)",
    authorization: `Bearer ${semJti}`,
    mensagem: "Token inválido ou expirado.",
  },
  {
    teste: "Listar usando o refresh token",
    authorization: `Bearer ${camily.refreshToken}`,
    mensagem: "Token inválido ou expirado.",
  },
];
 
for (const item of tokensRecusados) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/usuarios", {
      headers: { Authorization: item.authorization },
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 401);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 