import test from "node:test";
import assert from "node:assert/strict";
 
test("Abrir uma rota que não existe", async () => {
  const resposta = await fetch("http://localhost:3000/nao-existe");
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 404);
  assert.equal(dados.mensagem, "Rota não encontrada.");
});
 
test("Cadastrar em /usuarios", async () => {
  const resposta = await fetch("http://localhost:3000/usuarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nome: "Camily teste",
      cpf: "73184620590",
      email: "camily.teste@example.com",
      password: "Senha#Forte123",
      data_nascimento: "1990-05-20",
    }),
  });
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 404);
  assert.equal(dados.mensagem, "Rota não encontrada.");
});
 
test("Usar GET no login", async () => {
  const resposta = await fetch("http://localhost:3000/login");
  const dados: any = await resposta.json();
 
  assert.equal(resposta.status, 404);
  assert.equal(dados.mensagem, "Rota não encontrada.");
});
 