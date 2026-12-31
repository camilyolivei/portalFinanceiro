import "dotenv/config";
import pg from "pg";
import test, { after } from "node:test";
import assert from "node:assert/strict";
 
// Só estas contas são apagadas do banco
const emails = [
  "camily.teste@example.com",
  "joao.teste@example.com",
  "camily.nova@example.com",
  "joao.novo@example.com",
  "roubado@example.com",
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
 
test("Camily atualiza o próprio nome", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: JSON.stringify({ nome: "Camily Atualizada" }),
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário atualizado com sucesso!");
  assert.equal(dados.usuario.nome, "Camily Atualizada");
});
 
test("João atualiza e-mail e data de nascimento", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${joao.usuario.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${joao.acessToken}`,
      },
      body: JSON.stringify({
        email: "joao.novo@example.com",
        data_nascimento: "1985-10-03",
      }),
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário atualizado com sucesso!");
  assert.equal(dados.usuario.email, "joao.novo@example.com");
  assert.equal(dados.usuario.data_nascimento.slice(0, 10), "1985-10-03");
});
 
test("Camily atualiza todos os campos", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: JSON.stringify({
        nome: "Camily Completa",
        cpf: "756.900.720-44",
        email: "camily.nova@example.com",
        data_nascimento: "1991-01-15",
      }),
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário atualizado com sucesso!");
  assert.equal(dados.usuario.nome, "Camily Completa");
  assert.equal(dados.usuario.cpf, "75690072044");
  assert.equal(dados.usuario.email, "camily.nova@example.com");
  assert.equal(dados.usuario.data_nascimento.slice(0, 10), "1991-01-15");
});
 
test("Login com o e-mail novo", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.nova@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
});
 
const alteracoesProibidas = [
  {
    teste: "Camily tenta alterar a conta do João",
    id: joao.usuario.id,
    corpo: { nome: "João Alterado" },
  },
  {
    teste: "Camily tenta trocar o e-mail do João",
    id: joao.usuario.id,
    corpo: { email: "roubado@example.com" },
  },
  {
    teste: "Atualizar ID que não existe",
    id: 999999,
    corpo: { nome: "Camily" },
  },
];
 
for (const item of alteracoesProibidas) {
  test(item.teste, async () => {
    const resposta = await fetch(`http://localhost:3000/usuarios/${item.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: JSON.stringify(item.corpo),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 403);
    assert.equal(
      dados.mensagem,
      "Você não tem permissão para atualizar este usuário.",
    );
  });
}
 
test("João entra depois que a Camily trocou o e-mail dele", async () => {
  // A troca da Camily foi recusada, então vale o e-mail que o João escolheu
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "joao.novo@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
  assert.equal(dados.usuario.nome, "João Teste");
});
 
const dadosDeOutraPessoa = [
  {
    teste: "Atualizar com CPF de outro usuário",
    corpo: { cpf: "28461953746" },
    mensagem: "CPF já cadastrado.",
  },
  {
    teste: "Atualizar com e-mail de outro usuário",
    corpo: { email: "joao.novo@example.com" },
    mensagem: "E-mail já cadastrado.",
  },
  {
    teste: "Atualizar com e-mail de outro usuário em maiúsculas",
    corpo: { email: "JOAO.NOVO@EXAMPLE.COM" },
    mensagem: "E-mail já cadastrado.",
  },
];
 
for (const item of dadosDeOutraPessoa) {
  test(item.teste, async () => {
    const resposta = await fetch(
      `http://localhost:3000/usuarios/${camily.usuario.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${camily.acessToken}`,
        },
        body: JSON.stringify(item.corpo),
      },
    );
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 409);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Atualizar o nome tentando mudar também o ID e a senha", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: JSON.stringify({
        id: 1000,
        password: "Nova#Senha123",
        nome: "Camily Final",
      }),
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário atualizado com sucesso!");
  assert.equal(dados.usuario.id, camily.usuario.id);
  assert.equal(dados.usuario.nome, "Camily Final");
});
 
test("Login com a senha original depois do teste anterior", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "camily.nova@example.com",
      password: "Senha#Forte123",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Login realizado com sucesso!");
});
 
const atualizacoesInvalidas = [
  {
    teste: "Atualizar sem nenhum campo",
    corpo: {},
    mensagem: "Informe ao menos um campo para atualizar.",
  },
  {
    teste: "Atualizar a senha por esta rota",
    corpo: { password: "Nova#Senha123" },
    mensagem: "Informe ao menos um campo para atualizar.",
  },
  {
    teste: "Atualizar um campo que não existe",
    corpo: { papel: "ADMIN" },
    mensagem: "Informe ao menos um campo para atualizar.",
  },
  {
    teste: "Atualizar com nome nulo",
    corpo: { nome: null },
    mensagem: "Informe um nome válido.",
  },
  {
    teste: "Atualizar com nome vazio",
    corpo: { nome: "" },
    mensagem: "Informe um nome válido.",
  },
  {
    teste: "Atualizar com números no nome",
    corpo: { nome: "Camily 123" },
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Atualizar com e-mail inválido",
    corpo: { email: "x" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Atualizar com caractere nulo no e-mail",
    corpo: { email: "nulo\u0000@example.com" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Atualizar com CPF inválido",
    corpo: { cpf: "123" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Atualizar com data futura",
    corpo: { data_nascimento: "2999-01-01" },
    mensagem: "A data de nascimento não pode ser futura.",
  },
  {
    teste: "Atualizar com data que não existe",
    corpo: { data_nascimento: "1990-02-30" },
    mensagem: "Informe uma data de nascimento válida.",
  },
  {
    teste: "Atualizar com um campo válido e outro inválido",
    corpo: { nome: "Nao Gravar", cpf: "123" },
    mensagem: "Informe um CPF válido.",
  },
];
 
for (const item of atualizacoesInvalidas) {
  test(item.teste, async () => {
    const resposta = await fetch(
      `http://localhost:3000/usuarios/${camily.usuario.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${camily.acessToken}`,
        },
        body: JSON.stringify(item.corpo),
      },
    );
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Conferir que nada foi gravado no teste anterior", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    { headers: { Authorization: `Bearer ${camily.acessToken}` } },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 200);
  assert.equal(dados.mensagem, "Usuário consultado com sucesso!");
  assert.equal(dados.usuario.nome, "Camily Final");
  assert.equal(dados.usuario.cpf, "75690072044");
});
 
test("Atualizar sem corpo", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${camily.acessToken}` },
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Informe ao menos um campo para atualizar.");
});
 
test("Atualizar com JSON incompleto", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${camily.acessToken}`,
      },
      body: '{"nome":',
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "O JSON enviado é inválido.");
});
 
test("Atualizar ID maior que o limite do banco", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios/9999999999", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${camily.acessToken}`,
    },
    body: JSON.stringify({ nome: "Camily" }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 404);
  assert.equal(dados.mensagem, "Usuário não encontrado.");
});
 
test("Atualizar com ID em letras", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios/abc", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${camily.acessToken}`,
    },
    body: JSON.stringify({ nome: "Camily" }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Informe um ID válido.");
});
 
test("Atualizar sem token", async () => {
  const resposta = await fetch(
    `http://localhost:3000/usuarios/${camily.usuario.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome: "Camily" }),
    },
  );
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "Token não informado.");
});
 