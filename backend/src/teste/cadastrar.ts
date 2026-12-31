import "dotenv/config";
import pg from "pg";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
 
// Só estas contas são apagadas do banco
const emails = [
  "camily.teste@example.com",
  "joao.teste@example.com",
  "luiz.teste@example.com",
  "jose.teste@example.com",
  "limite.teste@example.com",
  "senha.teste@example.com",
  "bissexto.teste@example.com",
  "antigo.teste@example.com",
  "extra.teste@example.com",
  "dupla.teste@example.com",
  "outra.conta@example.com",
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
 
before(apagar); // apaga antes dos testes
after(apagar); // apaga depois dos testes
 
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
 
for (const usuario of usuarios) {
  test(`Cadastrar usuário(a): ${usuario.nome}`, async () => {
    const resposta = await fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(usuario),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 201);
    assert.equal(dados.mensagem, "Usuário cadastrado com sucesso!");
  });
}
 
// { ...usuarios[0], ...item.campos } são os dados da Camily com os campos trocados
const cadastrosValidos = [
  {
    teste: "Cadastrar com acento, hífen e apóstrofo no nome",
    campos: {
      nome: "José D'Ávila-Conceição",
      cpf: "45333147833",
      email: "jose.teste@example.com",
    },
  },
  {
    teste: "Cadastrar com nome de 150 letras",
    campos: {
      nome: "a".repeat(150),
      cpf: "93288040786",
      email: "limite.teste@example.com",
    },
  },
  {
    teste: "Cadastrar com senha de 8 caracteres",
    campos: {
      password: "Ab#12345",
      cpf: "23862551156",
      email: "senha.teste@example.com",
    },
  },
  {
    teste: "Cadastrar com 29/02 em ano bissexto",
    campos: {
      data_nascimento: "2000-02-29",
      cpf: "84873331170",
      email: "bissexto.teste@example.com",
    },
  },
  {
    teste: "Cadastrar com nascimento em 1800",
    campos: {
      data_nascimento: "1800-01-01",
      cpf: "38798113500",
      email: "antigo.teste@example.com",
    },
  },
  {
    teste: "Cadastrar escolhendo o próprio ID e papel",
    campos: {
      id: 999999,
      papel: "ADMIN",
      cpf: "11971814741",
      email: "extra.teste@example.com",
    },
  },
];
 
for (const item of cadastrosValidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...usuarios[0], ...item.campos }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 201);
    assert.equal(dados.mensagem, "Usuário cadastrado com sucesso!");
  });
}
 
const cadastrosRepetidos = [
  {
    teste: "Cadastrar com CPF já existente",
    campos: { email: "outra.conta@example.com" },
    mensagem: "CPF já cadastrado.",
  },
  {
    teste: "Cadastrar com CPF já existente, agora com pontos e hífen",
    campos: { cpf: "731.846.205-90", email: "outra.conta@example.com" },
    mensagem: "CPF já cadastrado.",
  },
  {
    teste: "Cadastrar com e-mail já existente",
    campos: { cpf: "33976260053" },
    mensagem: "E-mail já cadastrado.",
  },
  {
    teste: "Cadastrar com e-mail já existente em maiúsculas",
    campos: {
      cpf: "33976260053",
      email: "CAMILY.TESTE@EXAMPLE.COM",
      password: "Outra#Senha456",
    },
    mensagem: "E-mail já cadastrado.",
  },
];
 
for (const item of cadastrosRepetidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...usuarios[0], ...item.campos }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 409);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Login com o e-mail em maiúsculas e a senha do cadastro barrado", async () => {
  const resposta = await fetch("http://localhost:3000/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "CAMILY.TESTE@EXAMPLE.COM",
      password: "Outra#Senha456",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 401);
  assert.equal(dados.mensagem, "E-mail ou senha incorretos.");
});
 
// undefined quer dizer que o campo não é enviado
const cadastrosInvalidos = [
  {
    teste: "Cadastrar sem o nome",
    campos: { nome: undefined },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar sem o CPF",
    campos: { cpf: undefined },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar sem o e-mail",
    campos: { email: undefined },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar sem a senha",
    campos: { password: undefined },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar sem a data de nascimento",
    campos: { data_nascimento: undefined },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar com nome vazio",
    campos: { nome: "" },
    mensagem: "Preencha todos os campos.",
  },
  {
    teste: "Cadastrar com CPF vazio",
    campos: { cpf: "" },
    mensagem: "Preencha todos os campos.",
  },
  {
    teste: "Cadastrar com e-mail vazio",
    campos: { email: "" },
    mensagem: "Preencha todos os campos.",
  },
  {
    teste: "Cadastrar com senha vazia",
    campos: { password: "" },
    mensagem: "Preencha todos os campos.",
  },
  {
    teste: "Cadastrar com data de nascimento vazia",
    campos: { data_nascimento: "" },
    mensagem: "Preencha todos os campos.",
  },
  {
    teste: "Cadastrar com nome nulo",
    campos: { nome: null },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar com CPF em número",
    campos: { cpf: 73184620590 },
    mensagem: "Todos os campos devem ser preenchidos corretamente.",
  },
  {
    teste: "Cadastrar com nome só de espaços",
    campos: { nome: "   " },
    mensagem: "Informe um nome válido.",
  },
  {
    teste: "Cadastrar com números no nome",
    campos: { nome: "Camily 123" },
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Cadastrar com dois espaços seguidos no nome",
    campos: { nome: "Camily  teste" },
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Cadastrar com HTML no nome",
    campos: { nome: "<script>alert(1)</script>" },
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Cadastrar com SQL no nome",
    campos: { nome: "x'); DROP TABLE usuario;--" },
    mensagem:
      "O nome deve conter apenas letras, espaços, hífens ou apóstrofos.",
  },
  {
    teste: "Cadastrar com nome de 151 letras",
    campos: { nome: "a".repeat(151) },
    mensagem: "O nome deve possuir no máximo 150 caracteres.",
  },
  {
    teste: "Cadastrar com CPF inválido",
    campos: { cpf: "73184620500" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Cadastrar com CPF de dígitos iguais",
    campos: { cpf: "11111111111" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Cadastrar com CPF de 10 dígitos",
    campos: { cpf: "7318462059" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Cadastrar com letras no CPF",
    campos: { cpf: "7318462059a" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Cadastrar com CPF de máscara incompleta",
    campos: { cpf: "731.84620590" },
    mensagem: "Informe um CPF válido.",
  },
  {
    teste: "Cadastrar com e-mail inválido",
    campos: { email: "camily.com" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Cadastrar com e-mail sem ponto no domínio",
    campos: { email: "camily@example" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Cadastrar com e-mail com dois @",
    campos: { email: "a@b@example.com" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Cadastrar com espaço no meio do e-mail",
    campos: { email: "camily teste@example.com" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Cadastrar com e-mail de 151 caracteres",
    campos: { email: "a".repeat(139) + "@example.com" },
    mensagem: "O e-mail deve possuir no máximo 150 caracteres.",
  },
  {
    teste: "Cadastrar com caractere nulo no e-mail",
    campos: { email: "nulo\u0000@example.com" },
    mensagem: "Informe um e-mail válido.",
  },
  {
    teste: "Cadastrar com senha curta",
    campos: { password: "Ab#1" },
    mensagem: "A senha deve possuir no mínimo 8 caracteres.",
  },
  {
    teste: "Cadastrar com senha fraca",
    campos: { password: "senhafraca" },
    mensagem:
      "A senha deve conter letra maiúscula, minúscula, número e caractere especial.",
  },
  {
    teste: "Cadastrar com senha sem maiúscula",
    campos: { password: "senha#forte123" },
    mensagem:
      "A senha deve conter letra maiúscula, minúscula, número e caractere especial.",
  },
  {
    teste: "Cadastrar com senha sem minúscula",
    campos: { password: "SENHA#FORTE123" },
    mensagem:
      "A senha deve conter letra maiúscula, minúscula, número e caractere especial.",
  },
  {
    teste: "Cadastrar com senha sem número",
    campos: { password: "Senha#Forte" },
    mensagem:
      "A senha deve conter letra maiúscula, minúscula, número e caractere especial.",
  },
  {
    teste: "Cadastrar com senha sem caractere especial",
    campos: { password: "SenhaForte123" },
    mensagem:
      "A senha deve conter letra maiúscula, minúscula, número e caractere especial.",
  },
  {
    teste: "Cadastrar com senha só de espaços",
    campos: { password: "        " },
    mensagem: "Informe uma senha.",
  },
  {
    teste: "Cadastrar o Luiz Felipe com data que não existe",
    campos: { nome: "Luiz Felipe Teste", data_nascimento: "1990-02-30" },
    mensagem: "Informe uma data de nascimento válida.",
  },
  {
    teste: "Cadastrar com data em outro formato",
    campos: { data_nascimento: "20/05/1990" },
    mensagem: "Informe uma data no formato AAAA-MM-DD.",
  },
  {
    teste: "Cadastrar com data e hora",
    campos: { data_nascimento: "1990-05-20T00:00:00Z" },
    mensagem: "Informe uma data no formato AAAA-MM-DD.",
  },
  {
    teste: "Cadastrar com mês 13",
    campos: { data_nascimento: "1990-13-01" },
    mensagem: "Informe uma data de nascimento válida.",
  },
  {
    teste: "Cadastrar com 29/02 em ano não bissexto",
    campos: { data_nascimento: "2023-02-29" },
    mensagem: "Informe uma data de nascimento válida.",
  },
  {
    teste: "Cadastrar com data futura",
    campos: { data_nascimento: "2999-01-01" },
    mensagem: "A data de nascimento não pode ser futura.",
  },
];
 
for (const item of cadastrosInvalidos) {
  test(item.teste, async () => {
    const resposta = await fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...usuarios[0], ...item.campos }),
    });
    const dados: any = await resposta.json();
 
    assert.equal(resposta.status, 400);
    assert.equal(dados.mensagem, item.mensagem);
  });
}
 
test("Cadastrar com corpo vazio", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(
    dados.mensagem,
    "Todos os campos devem ser preenchidos corretamente.",
  );
});
 
test("Cadastrar sem corpo", async () => {
  const resposta = await fetch("http://localhost:3000/", { method: "POST" });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Dados da requisição inválidos.");
});
 
test("Cadastrar enviando uma lista", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([]),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Dados da requisição inválidos.");
});
 
test("Cadastrar com JSON incompleto", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"nome":',
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "O JSON enviado é inválido.");
});
 
test("Cadastrar enviando texto em vez de JSON", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(usuarios[0]),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 400);
  assert.equal(dados.mensagem, "Dados da requisição inválidos.");
});
 
test("Cadastrar com corpo maior que 100 KB", async () => {
  const resposta = await fetch("http://localhost:3000/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...usuarios[0], nome: "a".repeat(200000) }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 413);
  assert.equal(dados.mensagem, "O corpo da requisição é grande demais.");
});
 
test("Cadastrar a mesma pessoa duas vezes ao mesmo tempo", async () => {
  const pessoa = {
    ...usuarios[0],
    cpf: "07056148913",
    email: "dupla.teste@example.com",
  };
 
  // Promise.all envia as duas requisições juntas
  const respostas = await Promise.all([
    fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pessoa),
    }),
    fetch("http://localhost:3000/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pessoa),
    }),
  ]);
  const status = respostas.map((resposta) => resposta.status).sort();
 
  assert.deepEqual(status, [201, 409]);
});
 