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
 
// true: a pessoa deve aparecer na busca. false: não deve aparecer.
// No endereço, %20 é um espaço e %25 é o símbolo %.
const buscas = [
  {
    teste: "Buscar a Camily",
    busca: "?nome=Camily",
    camily: true,
    joao: false,
  },
  { teste: "Buscar o João", busca: "?nome=João", camily: false, joao: true },
  {
    teste: "Buscar parte do nome",
    busca: "?nome=teste",
    camily: true,
    joao: true,
  },
  {
    teste: "Buscar com letras maiúsculas",
    busca: "?nome=CAMILY",
    camily: true,
    joao: false,
  },
  { teste: "Buscar uma letra só", busca: "?nome=c", camily: true, joao: false },
  {
    teste: "Buscar com espaços em volta",
    busca: "?nome=%20Camily%20",
    camily: true,
    joao: false,
  },
  {
    teste: "Buscar João sem o til",
    busca: "?nome=Joao",
    camily: false,
    joao: false,
  },
  {
    teste: "Buscar nome que não existe",
    busca: "?nome=Inexistente",
    camily: false,
    joao: false,
  },
];
 
for (const item of buscas) {
  test(item.teste, async () => {
    const resposta = await fetch(
      `http://localhost:3000/usuarios/buscar${item.busca}`,
      { headers: { Authorization: `Bearer ${camily.acessToken}` } },
    );
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 200);
    assert.equal(dados.mensagem, "Usuários encontrados com sucesso!");
 
    // O seu banco pode ter outras contas, então procura só as duas do teste
    const encontrados = dados.usuarios.map((usuario: any) => usuario.email);
    assert.equal(encontrados.includes("camily.teste@example.com"), item.camily);
    assert.equal(encontrados.includes("joao.teste@example.com"), item.joao);
  });
}
 
const buscasInvalidas = [
  {
    teste: "Buscar sem informar o nome",
    busca: "",
    mensagem: "Informe um único nome para a busca.",
  },
  {
    teste: "Buscar com nome vazio",
    busca: "?nome=",
    mensagem: "Informe um nome válido.",
  },
  {
    teste: "Buscar só com espaços",
    busca: "?nome=%20%20",
    mensagem: "Informe um nome válido.",
  },
  {
    teste: "Buscar com números",
    busca: "?nome=123",
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Buscar com o símbolo %",
    busca: "?nome=%25",
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Buscar com SQL",
    busca: "?nome='%20OR%201=1--",
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Buscar com nome de 151 letras",
    busca: "?nome=" + "a".repeat(151),
    mensagem: "O nome deve possuir no máximo 150 caracteres.",
  },
  {
    teste: "Buscar com dois nomes",
    busca: "?nome=Camily&nome=Teste",
    mensagem: "Informe um único nome para a busca.",
  },
];
 
for (const item of buscasInvalidas) {
  test(item.teste, async () => {
    const resposta = await fetch(
      `http://localhost:3000/usuarios/buscar${item.busca}`,
      { headers: { Authorization: `Bearer ${camily.acessToken}` } },
    );
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Buscar sem token", async () => {
  const resposta = await fetch(
    "http://localhost:3000/usuarios/buscar?nome=Camily",
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 