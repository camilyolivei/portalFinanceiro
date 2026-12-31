# Portal Financeiro

Documentação do backend da API de usuários do Portal Financeiro. Este README descreve as tecnologias, configuração local, banco PostgreSQL, Redis, autenticação, rotas e comandos disponíveis no projeto.

Para instalar do zero, siga as etapas de 3 a 11 na ordem em que aparecem. As seções seguintes são material de consulta. Os comandos servem para o PowerShell; quando o comando muda no Git Bash, a versão equivalente aparece logo abaixo.

## Sumário

**Instalação e execução**

1. [Visão geral](#1-visão-geral)
2. [Tecnologias e versões](#2-tecnologias-e-versões)
3. [Pré-requisitos](#3-pré-requisitos)
4. [Clonar o repositório](#4-clonar-o-repositório)
5. [Instalar as dependências](#5-instalar-as-dependências)
6. [Configurar o PostgreSQL](#6-configurar-o-postgresql)
7. [Criar as tabelas](#7-criar-as-tabelas)
8. [Configurar o Redis no Upstash](#8-configurar-o-redis-no-upstash)
9. [Configurar as variáveis de ambiente](#9-configurar-as-variáveis-de-ambiente)
10. [Iniciar a API](#10-iniciar-a-api)
11. [Testar e validar o funcionamento](#11-testar-e-validar-o-funcionamento)

**Consulta**

12. [Rotas da API](#12-rotas-da-api)
13. [Autenticação e tokens](#13-autenticação-e-tokens)
14. [Redis no projeto](#14-redis-no-projeto)
15. [Regras de negócio e decisões de segurança](#15-regras-de-negócio-e-decisões-de-segurança)
16. [Como a aplicação está organizada](#16-como-a-aplicação-está-organizada)

## 1. Visão geral

O backend é uma API HTTP em Express e TypeScript. Atualmente, a API implementa cadastro, consulta, busca, atualização, exclusão, login e renovação de tokens. O roteador é montado na raiz (`/`); as rotas CRUD protegidas incluem o segmento `/usuarios` no próprio caminho.

O PostgreSQL persiste os usuários. O Redis é usado pelo fluxo de refresh tokens para armazenar os hashes de refresh tokens e, quando a invalidação é chamada, registrar access tokens bloqueados até o vencimento.

## 2. Tecnologias e versões

Versões encontradas no ambiente e nos arquivos de dependências:

| Tecnologia | Versão observada ou travada | Uso |
|---|---:|---|
| Node.js | v26.15.1 no ambiente local | Executa o backend e as ferramentas JavaScript |
| npm | 12.2.3 no ambiente local | Instala dependências e executa scripts |
| TypeScript | 7.0.2 | Tipagem e compilação do código TypeScript |
| Express | 5.3.0 | Servidor HTTP e roteamento |
| PostgreSQL | 19.0 no banco consultado | Persistência relacional |
| `pg` | 8.23.1 | Cliente PostgreSQL para Node.js |
| Redis | 8.4.0 no Upstash | Armazenamento temporário de estado dos tokens |
| `ioredis` | 6.1.1 | Cliente Redis para Node.js |
| `jsonwebtoken` | 9.0.3 | Assinatura e verificação de JWT |
| `bcrypt` | 6.0.0 | Hash e comparação de senhas |
| `dotenv` | 18.0.10 | Carrega variáveis do arquivo `.env` |
| `tsx` | 4.23.15 | Executa TypeScript em desenvolvimento |

Dependências de tipos instaladas para desenvolvimento:

- `@types/bcrypt` 6.0.0
- `@types/cookie-parser` 1.4.10
- `@types/cors` 2.8.19
- `@types/express` 5.0.6
- `@types/jsonwebtoken` 9.0.10
- `@types/node` 26.6.11
- `@types/pg` 8.23.1

O `package-lock.json` registra as versões instaladas. O `package.json` não declara uma versão mínima de Node.js usando o campo `engines`. Ele também lista o pacote npm `node` na versão travada 26.15.1; isso não é o mesmo que declarar formalmente a versão de runtime exigida pelo projeto. Para reproduzir o ambiente que foi verificado, use Node.js 26.15.1 e npm 12.2.3.

Outras dependências presentes:

- `cors` 2.8.6: biblioteca disponível, mas o middleware CORS não está configurado atualmente em `src/app.ts`.
- `cookie-parser` 1.4.7: biblioteca disponível, mas não está sendo usada atualmente; a autenticação usa o header `Authorization`.

### Compatibilidade

As versões da tabela são compatíveis entre si. O pacote com a maior exigência de Node.js é o `ioredis` 6.1.1, que pede a versão 20 ou superior. O npm 12.2.3 aceita Node.js 22.22.2 ou superior da linha 22, 24.15.0 ou superior da linha 24, ou 26 em diante; portanto, funciona com o Node.js 26.15.1.

## 3. Pré-requisitos

Para executar o backend localmente, providencie:

1. Node.js e npm. As versões observadas estão na tabela acima.
2. PostgreSQL em execução e uma database configurada. A instalação está na [etapa 6](#6-configurar-o-postgresql).
3. Uma conta no [Upstash](https://upstash.com/), que fornece o Redis como serviço externo, acessível por URL. Não é preciso instalar o Redis no computador. A configuração está na [etapa 8](#8-configurar-o-redis-no-upstash).
4. As variáveis de ambiente descritas na seção [Configurar as variáveis de ambiente](#9-configurar-as-variáveis-de-ambiente).
5. Acesso ao terminal PowerShell, Git Bash, Terminal do VS Code ou outro terminal compatível.
6. Postman, para enviar e acompanhar as requisições descritas em [Testar e validar o funcionamento](#11-testar-e-validar-o-funcionamento).
7. Git, para clonar o repositório.

Para conferir as versões instaladas:

```powershell
node --version
npm --version
```

## 4. Clonar o repositório

```powershell
git clone https://github.com/camilyolivei/portalFinanceiro.git
Set-Location .\portalFinanceiro
```

No Git Bash:

```bash
git clone https://github.com/camilyolivei/portalFinanceiro.git
cd portalFinanceiro
```

No PowerShell, a partir da raiz do repositório, entre na pasta `backend`:

```powershell
Set-Location .\backend
```

No Git Bash:

```bash
cd backend
```

As próximas etapas são executadas dentro da pasta `backend`.

## 5. Instalar as dependências

```powershell
npm install
```

Para instalar exatamente as versões registradas no `package-lock.json`, use `npm ci` no lugar de `npm install`.

> Com o npm 12, a instalação pode terminar com o aviso `install scripts blocked` para `bcrypt`, `esbuild` e `node`. Em um teste no Linux com Node.js 26.15.1 e npm 12.2.3, a API funcionou normalmente sem aprovar esses scripts.

## 6. Configurar o PostgreSQL

O projeto usa o PostgreSQL por meio do pacote `pg`. A configuração de conexão fica em `backend/src/config/database.ts` e lê `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_DATABASE`.

### Instalar no Windows

1. Baixe o instalador para Windows na [página oficial do PostgreSQL](https://www.postgresql.org/download/windows/).
2. Execute o instalador e mantenha anotados o usuário administrador criado e a senha escolhida.
3. Use a porta padrão `5432`, a menos que já exista outro PostgreSQL usando essa porta.
4. Inicie o serviço PostgreSQL pelo instalador, pelo aplicativo Services do Windows ou pelo pgAdmin.
5. Abra o SQL Shell (`psql`) ou o Query Tool do pgAdmin e conecte-se como administrador.

### Criar usuário e database

Execute os comandos abaixo conectado como administrador. Troque a senha de exemplo por uma senha local própria:

```sql
CREATE USER portal_financeiro_user WITH LOGIN PASSWORD 'troque-esta-senha';
CREATE DATABASE portal_financeiro OWNER portal_financeiro_user;
```

Guarde a senha escolhida: ela será o valor de `DB_PASSWORD` na [etapa 9](#9-configurar-as-variáveis-de-ambiente).

## 7. Criar as tabelas

Depois de criar a database, conecte-se a `portal_financeiro` usando o usuário `portal_financeiro_user` no `psql` ou no Query Tool do pgAdmin e execute o schema abaixo:

```sql
CREATE TABLE usuario (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    cpf             VARCHAR(14) UNIQUE NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    password        VARCHAR(255) NOT NULL,
    data_nascimento DATE NOT NULL,
    data_criacao    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX usuario_email_lower_key ON usuario (LOWER(email));

CREATE TABLE papel (
    id           SERIAL PRIMARY KEY,
    nome         VARCHAR(100) NOT NULL,
    status       VARCHAR(10) NOT NULL CHECK (status IN ('ATIVO', 'INATIVO')),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sistemas (
    id           SERIAL PRIMARY KEY,
    nome         VARCHAR(100) NOT NULL,
    status       VARCHAR(10) NOT NULL CHECK (status IN ('ATIVO', 'INATIVO')),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE telas (
    id           SERIAL PRIMARY KEY,
    nome         VARCHAR(100) NOT NULL,
    status       VARCHAR(10) NOT NULL CHECK (status IN ('ATIVO', 'INATIVO')),
    id_sistema   INTEGER NOT NULL REFERENCES sistemas (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE usuario_papel (
    id_usuario   INTEGER NOT NULL REFERENCES usuario (id),
    id_papel     INTEGER NOT NULL REFERENCES papel (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_usuario, id_papel)
);

CREATE TABLE papel_sistema (
    id_papel     INTEGER NOT NULL REFERENCES papel (id),
    id_sistema   INTEGER NOT NULL REFERENCES sistemas (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_papel, id_sistema)
);

CREATE TABLE papel_tela (
    id_papel     INTEGER NOT NULL REFERENCES papel (id),
    id_tela      INTEGER NOT NULL REFERENCES telas (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_papel, id_tela)
);

CREATE TABLE usuario_sistema (
    id_usuario   INTEGER NOT NULL REFERENCES usuario (id),
    id_sistema   INTEGER NOT NULL REFERENCES sistemas (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_usuario, id_sistema)
);

CREATE TABLE usuario_tela (
    id_usuario   INTEGER NOT NULL REFERENCES usuario (id),
    id_tela      INTEGER NOT NULL REFERENCES telas (id),
    data_criacao TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id_usuario, id_tela)
);
```

O schema cria as tabelas de usuários, papéis, sistemas, telas e seus relacionamentos. `cpf` e `email` são únicos; os campos `status` aceitam apenas `ATIVO` ou `INATIVO`; `data_criacao` recebe o horário atual automaticamente.

O índice `usuario_email_lower_key` impede dois cadastros com o mesmo e-mail escrito com maiúsculas e minúsculas diferentes, como `maria@example.com` e `MARIA@example.com`. Se as tabelas já existirem, execute somente a linha do `CREATE UNIQUE INDEX`; ela falha se já houver e-mails repetidos dessa forma.

Para conferir as tabelas no `psql`:

```text
\dt
\d usuario
```

> O repositório não possui migrações SQL. Em outro computador ou ambiente, crie a database e execute esse schema antes de iniciar a API. Execute-o uma única vez em uma database vazia.

## 8. Configurar o Redis no Upstash

O Redis deste projeto é um serviço externo, hospedado no Upstash. Ele é independente do PostgreSQL configurado nas etapas anteriores: tem conexão e credenciais próprias.

1. Entre no [console do Upstash](https://console.upstash.com/) e crie um banco Redis.
2. Abra a página do banco, vá à seção **Connect** e selecione a aba **TCP**.
3. Copie a URL de conexão, no formato `rediss://default:SENHA@HOST:PORTA`.
4. Guarde a URL: ela será o valor de `REDIS_URL` na [etapa 9](#9-configurar-as-variáveis-de-ambiente).

Use a URL da aba TCP, e não os valores `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`, que são da API REST do Upstash e não funcionam com o `ioredis`.

### Formato da URL

A conexão é criada em `backend/src/config/redis.ts` a partir de `REDIS_URL`. O código aceita uma URL Redis. Exemplos de formato:

```text
redis://localhost:6379
rediss://default:SENHA@HOST:PORTA
```

Use `redis://` para uma instância local sem TLS. Para serviços hospedados que exigem TLS, use a URL `rediss://` fornecida pelo provedor. Não publique a senha da URL.

O papel do Redis no projeto está explicado em [Redis no projeto](#14-redis-no-projeto).

## 9. Configurar as variáveis de ambiente

Siga os passos abaixo dentro da pasta `backend`.

### 9.1. Conferir o arquivo `.gitignore`

O projeto já possui `backend/.gitignore`, que ignora `node_modules` e arquivos `.env`. Se esse arquivo não existir no seu ambiente, crie-o dentro de `backend` com pelo menos estas linhas:

```gitignore
node_modules
.env
```

`node_modules` contém dependências que podem ser recriadas com `npm install`. O `.env` contém senhas e chaves secretas, por isso nenhum dos dois deve ser enviado ao GitHub.

### 9.2. Criar o arquivo `.env`

Dentro da pasta `backend`, copie o arquivo de exemplo e nomeie a cópia como `.env`:

```powershell
Copy-Item exemplo.env .env
```

No Git Bash:

```bash
cp exemplo.env .env
```

### 9.3. Preencher o `.env`

O arquivo `.env` deve conter os valores locais abaixo:

```env
# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_DATABASE=portal_financeiro
DB_USER=portal_financeiro_user
DB_PASSWORD=

# JWT (mínimo de 32 caracteres)
JWT_SECRET=

# Redis (copie a URL de conexão exibida no painel do Upstash)
REDIS_URL=
```

Preencha os campos vazios:

- `DB_PASSWORD`: senha do usuário do PostgreSQL local, definida na [etapa 6](#6-configurar-o-postgresql).
- `REDIS_URL`: URL de conexão exibida no painel do Upstash, normalmente iniciada por `rediss://`. É a URL copiada na [etapa 8](#8-configurar-o-redis-no-upstash).
- `JWT_SECRET`: chave aleatória com pelo menos 32 caracteres. Gere-a com o comando abaixo e cole o resultado no `.env`.

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Como alternativa, para gerar um segredo aleatório de 32 bytes (64 caracteres hexadecimais) no Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copie o valor gerado para `JWT_SECRET`. O código exige que o segredo tenha pelo menos 32 caracteres. Em produção, use um segredo aleatório forte e mantenha-o fora do código, do README, do Git e de logs.

Nunca coloque senhas reais no `exemplo.env`, pois esse arquivo de exemplo pode ser enviado ao GitHub. Mantenha os valores secretos somente no `.env`, que é ignorado pelo Git.

### 9.4. Referência das variáveis

`PORT` é opcional e, quando não definida, a API usa a porta `3000`.

| Variável | Finalidade |
|---|---|
| `PORT` | Porta HTTP; se omitida, o servidor usa `3000` |
| `DB_HOST` | Host do PostgreSQL |
| `DB_PORT` | Porta do PostgreSQL, normalmente `5432` |
| `DB_USER` | Usuário PostgreSQL |
| `DB_PASSWORD` | Senha do usuário PostgreSQL |
| `DB_DATABASE` | Nome da database |
| `JWT_SECRET` | Segredo para assinar e verificar access tokens |
| `REDIS_URL` | URL de conexão com Redis |

## 10. Iniciar a API

Com o PostgreSQL em execução, o Redis criado no Upstash e o `.env` preenchido, inicie em desenvolvimento a partir de `backend`:

```powershell
npm run dev
```

Quando iniciar corretamente, o servidor informa a porta no terminal, com a mensagem `Escutando na porta 3000`. A base URL da API é `http://localhost:3000` por padrão.

Deixe esse terminal aberto enquanto usar a API. Para executar outros comandos, abra um segundo terminal na pasta `backend`. Para encerrar a API, pressione `Ctrl+C`.

### Comandos do projeto

Execute os comandos a partir de `backend`:

| Comando | Função |
|---|---|
| `npm ci` | Instala as dependências do lockfile |
| `npm run dev` | Inicia o servidor de desenvolvimento com `tsx watch` |
| `npx tsc --noEmit` | Verifica os tipos sem gerar arquivos |
| `npm run build` | Executa o compilador TypeScript |
| `npm start` | Tenta iniciar `dist/server.js` |

> **Atenção ao build/start:** no `tsconfig.json`, `outDir` está comentado, enquanto o script `start` espera `dist/server.js`. Sem configurar a pasta de saída, `npm run build` pode gerar arquivos JavaScript ao lado dos arquivos TypeScript e `npm start` não encontrar `dist/server.js`. O comando `npx tsc --noEmit` é a forma segura de verificar tipos sem gerar arquivos. Não há script `npm test` nem suíte de testes automatizados configurada no `package.json`.

## 11. Testar e validar o funcionamento

### 11.1. Conferir a conexão com o Redis

Para testar a conectividade pelo código existente, em um segundo terminal, a partir de `backend`:

```powershell
npx tsx src/testarRedis.ts
```

Uma conexão bem-sucedida imprime `Conexão com Redis: PONG`. O arquivo de teste encerra a conexão Redis ao terminar.

> **Se aparecer o erro `Stream isn't writeable and enableOfflineQueue options is false`:** o arquivo enviou o `PING` antes de a conexão ficar pronta, e isso não indica falha no Redis. Nesse caso, valide a conexão pelo login da etapa 11.4: se ele responder HTTP `200`, o Redis está acessível; se responder `503`, não está.

### 11.2. Preparar o Postman

Os testes manuais das rotas podem ser feitos pelo Postman. Antes, inicie a API com `npm run dev`, confirme que PostgreSQL e Redis estão acessíveis e crie um ambiente no Postman com estas variáveis:

| Variável | Valor inicial |
|---|---|
| `baseUrl` | `http://localhost:3000` |
| `idUsuario` | Preencha com o ID retornado no login |
| `accessToken` | Preenchida pelo login |
| `refreshToken` | Preenchida pelo login e atualizada a cada refresh |
| `idSessao` | Preenchida pelo login |

Para cada requisição com corpo, selecione **Body > raw > JSON**. Use uma conta de teste e valores de CPF/e-mail ainda não cadastrados.

### 11.3. Cadastrar usuário

- Método e URL: `POST {{baseUrl}}/`
- Corpo: use o exemplo da seção [Cadastro](#cadastro).
- Esperado: HTTP `201`. A resposta atual não inclui o ID; faça login para obter o ID do usuário.

### 11.4. Fazer login e guardar os tokens

- Método e URL: `POST {{baseUrl}}/login`
- Corpo: use o exemplo da seção [Login](#login).
- Esperado: HTTP `200`.
- No separador **Scripts > Post-response**, opcionalmente guarde os valores retornados no ambiente:

```javascript
if (pm.response.code === 200) {
  const resposta = pm.response.json();
  pm.environment.set('idUsuario', resposta.usuario.id);
  pm.environment.set('accessToken', resposta.acessToken);
  pm.environment.set('refreshToken', resposta.refreshToken);
  pm.environment.set('idSessao', resposta.idSessao);
}
```

### 11.5. Testar as rotas protegidas

Nas requisições protegidas, abra **Authorization**, escolha **Bearer Token** e informe `{{accessToken}}`.

| Método | URL no Postman | Resultado esperado |
|---|---|---|
| `GET` | `{{baseUrl}}/usuarios` | Lista usuários com HTTP `200` |
| `GET` | `{{baseUrl}}/usuarios/buscar?nome=Maria` | Busca por nome com HTTP `200` quando houver resultados |
| `GET` | `{{baseUrl}}/usuarios/{{idUsuario}}` | Consulta o usuário com HTTP `200` |
| `PATCH` | `{{baseUrl}}/usuarios/{{idUsuario}}` | Atualiza os campos enviados e retorna HTTP `200` |

Para o `PATCH`, envie somente os campos que deseja alterar, por exemplo:

```json
{
  "nome": "Maria Souza"
}
```

Também verifique uma requisição protegida sem token e outra com token malformado; ambas devem ser recusadas com HTTP `401`.

### 11.6. Testar renovação e rotação do refresh token

- Método e URL: `POST {{baseUrl}}/refresh`
- Corpo:

```json
{
  "id": {{idUsuario}},
  "idSessao": "{{idSessao}}",
  "refreshToken": "{{refreshToken}}"
}
```

- Esperado: HTTP `200`, com o novo access token em `tokens.token` e o novo refresh token em `tokens.refreshToken`.
- Atualize `accessToken` e `refreshToken` com os valores novos antes de continuar. Isso pode ser automatizado em **Scripts > Post-response**:

```javascript
if (pm.response.code === 200) {
  const { tokens } = pm.response.json();
  pm.environment.set('accessToken', tokens.token);
  pm.environment.set('refreshToken', tokens.refreshToken);
}
```

Confirme que o access token novo funciona em uma rota protegida e que tentar renovar novamente com o refresh token anterior resulta em HTTP `401`. A renovação mantém o mesmo `idSessao`.

### 11.7. Exclusão opcional

`DELETE {{baseUrl}}/usuarios/{{idUsuario}}` remove o usuário permanentemente. Execute somente com um registro descartável se realmente quiser validar essa rota. Se quiser manter o usuário de teste, não envie essa requisição.

## 12. Rotas da API

Base URL local: `http://localhost:3000`

O arquivo `backend/src/app.ts` monta o roteador na raiz (`/`). As rotas públicas de cadastro, login e refresh ficam diretamente nessa raiz. As rotas CRUD protegidas são definidas com o caminho `/usuarios` no `routesUsuario.ts`.

| Método | Caminho | Autenticação | Descrição |
|---|---|---|---|
| `POST` | `/` | Pública | Cadastra usuário |
| `POST` | `/login` | Pública | Autentica e devolve tokens |
| `GET` | `/usuarios` | Bearer | Lista usuários |
| `GET` | `/usuarios/buscar?nome=...` | Bearer | Busca usuários pelo nome |
| `GET` | `/usuarios/:id` | Bearer | Consulta um usuário |
| `PATCH` | `/usuarios/:id` | Bearer | Atualiza nome, e-mail, CPF e/ou data de nascimento |
| `DELETE` | `/usuarios/:id` | Bearer | Exclui um usuário |
| `POST` | `/refresh` | Refresh token no corpo | Renova access e refresh tokens |
| `POST` | `/logout` | Bearer e ID da sessão no corpo | Encerra a sessão e invalida os tokens |

Monte a URL completa juntando a base URL ao caminho da tabela. Por exemplo, para listar usuários, use `GET http://localhost:3000/usuarios`. Nas rotas protegidas, envie:

```http
Authorization: Bearer <acessToken>
```

### Cadastro

`POST http://localhost:3000/`

Corpo esperado:

```json
{
  "nome": "Maria Silva",
  "cpf": "52998224725",
  "email": "maria@example.com",
  "password": "Senha#Forte123",
  "data_nascimento": "1990-05-20"
}
```

O código verifica o formato do CPF, e-mail, nome e data. A senha precisa ter pelo menos oito caracteres e no máximo 72 bytes, com letra maiúscula, letra minúscula, número e caractere especial. A senha é armazenada usando bcrypt com custo 10.

Resposta de sucesso: HTTP `201`. O cadastro atualmente devolve a data de criação, mas não o ID do usuário.

### Login

`POST http://localhost:3000/login`

```json
{
  "email": "maria@example.com",
  "password": "Senha#Forte123"
}
```

Resposta de sucesso: HTTP `200`, com usuário e tokens. O nome atual da propriedade do access token é `acessToken` (grafia usada pelo código).

> **Somente para a base de teste:** a resposta atual inclui o hash da senha dentro dos dados do usuário, conforme decisão do projeto. Não exponha esse hash em produção.

#### Limite de tentativas de login

O limite é de cinco tentativas por endereço IP e, quando o e-mail corresponde a uma conta existente, também por usuário. E-mails inexistentes são limitados pelo IP. Requisições com dados inválidos (por exemplo, sem e-mail ou senha) são rejeitadas antes de reservar uma tentativa e não contam como falha.

Antes de comparar a senha, o controller consulta o usuário e reserva atomicamente uma tentativa no Redis. A reserva conta para o limite enquanto a senha está sendo verificada; por isso, requisições simultâneas não conseguem todas passar pela verificação antes de o contador ser atualizado. Uma senha incorreta transforma a reserva em falha e retorna HTTP `401`. Uma requisição que excederia o limite retorna HTTP `429` sem comparar a senha. Essa resposta inclui `Retry-After`, em segundos.

As falhas expiram após 15 minutos desde a falha mais recente; cada nova senha incorreta renova esse prazo. Requisições já bloqueadas não o renovam. As reservas pendentes expiram após 30 segundos para evitar que uma interrupção deixe uma tentativa reservada indefinidamente. Um login bem-sucedido remove as falhas e a reserva do IP e, quando aplicável, do usuário.

Exemplo: se 30 requisições com senha incorreta chegarem simultaneamente do mesmo IP para uma conta existente, até cinco podem reservar tentativas e comparar a senha. Essas cinco retornam HTTP `401`; as outras 25 retornam HTTP `429`. O resumo abaixo representa a contagem feita pelo cliente de teste — a API responde individualmente a cada requisição:

```json
{
  "requisicoes_simultaneas": 30,
  "respostas": {
    "401": 5,
    "429": 25
  }
}
```

Exemplo de resposta de uma requisição bloqueada:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 1
Content-Type: application/json
```

```json
{
  "mensagem": "Muitas tentativas. Tente novamente mais tarde."
}
```

O valor de `Retry-After` varia: requisições bloqueadas enquanto as cinco reservas ainda estão em andamento podem receber uma espera curta; depois que as falhas são registradas, ele informa o tempo restante do bloqueio.

### Listagem, busca e consulta

- `GET http://localhost:3000/usuarios` lista usuários autenticados.
- `GET http://localhost:3000/usuarios/buscar?nome=Maria` procura nomes contendo o termo informado.
- `GET http://localhost:3000/usuarios/15` consulta um usuário pelo ID.

Todas exigem access token. A consulta individual, a atualização e a exclusão verificam que o ID solicitado corresponde ao usuário autenticado. A listagem pode incluir dados pessoais, como CPF e e-mail.

### Atualização

`PATCH http://localhost:3000/usuarios/15`

Envie um ou mais dos campos `nome`, `email`, `cpf` e `data_nascimento`:

```json
{
  "nome": "Maria Souza"
}
```

A rota retorna HTTP `200` se o registro foi atualizado. No ambiente de teste, o repository usa `RETURNING *`, o que também pode incluir o hash da senha na resposta.

### Exclusão

`DELETE http://localhost:3000/usuarios/15`

Exige access token e remove permanentemente o registro. O repository devolve `id`, `nome` e `email`. Um ID válido diferente do ID da conta autenticada retorna HTTP `403`, exista ou não. Repetir a exclusão da própria conta retorna HTTP `401`, como descrito em [Acesso e exclusão de usuários](#acesso-e-exclusão-de-usuários).

### Renovação

`POST http://localhost:3000/refresh`

```json
{
  "id": 15,
  "idSessao": "UUID-DA-SESSAO-RETORNADO-NO-LOGIN",
  "refreshToken": "REFRESH-TOKEN-ATUAL"
}
```

Resposta de sucesso: HTTP `200`, com os novos tokens em `tokens`. A propriedade do novo access token é `tokens.token`; a resposta também inclui o novo `jti` e o novo `refreshToken`. O endpoint retorna HTTP `401` para dados inválidos no corpo e para refresh token inválido, expirado ou já utilizado.

### Logout

`POST http://localhost:3000/logout`

O endpoint protegido `POST /logout` usa `invalidarTokens`: remove do Redis o refresh token da sessão informada e bloqueia o access token atual até o vencimento. Depois do logout, o mesmo access token não pode ser reutilizado; por isso, repetir o logout com esse token retorna HTTP `401`.

O corpo leva o ID da sessão retornado no login:

```json
{
  "idSessao": "UUID-DA-SESSAO-RETORNADO-NO-LOGIN"
}
```

### Validações e respostas

Respostas comuns implementadas:

| HTTP | Quando ocorre |
|---:|---|
| `200` | Consulta, atualização, exclusão ou login/refresh bem-sucedido |
| `201` | Cadastro bem-sucedido |
| `400` | Dados de entrada inválidos ou validação recusada, exceto em `/refresh`, que retorna `401` |
| `401` | Credenciais incorretas ou token ausente, inválido, expirado ou bloqueado |
| `403` | ID válido de uma conta diferente da conta autenticada |
| `429` | Tentativa de login bloqueada pelo limite de falhas do IP ou da conta |
| `404` | Rota ou recurso não encontrado, quando a autorização permite consultar o recurso |
| `409` | CPF ou e-mail já cadastrado |
| `413` | Corpo da requisição maior que 100 kB |
| `500` | Falha interna inesperada |
| `503` | Serviço temporariamente indisponível, por exemplo por falha de conexão com o Redis |

O middleware verifica que o header usa o formato `Bearer <token>` e confirma que o usuário do token ainda existe no PostgreSQL. Tokens JWT inválidos, expirados ou revogados e tokens associados a usuários excluídos são recusados com HTTP `401`.

## 13. Autenticação e tokens

### Por que existe o `TokenService`

`TokenService` centraliza as operações de token para evitar que cada rota implemente JWT e Redis de forma diferente. Ele cuida da assinatura e verificação dos JWTs, da criação e rotação de refresh tokens e do armazenamento temporário no Redis.

O access token é um JWT assinado com HS256, contém o ID do usuário no campo `sub`, um identificador `jti` e expira em 15 minutos. O refresh token é um UUID aleatório independente, com validade de sete dias no Redis. O cliente deve enviar o access token em `Authorization: Bearer <token>` para endpoints protegidos.

### Métodos do `TokenService`

| Método | O que faz |
|---|---|
| `gerarAcessToken(id)` | Valida o ID e `JWT_SECRET`; assina um JWT HS256 com `sub`, `jti` e expiração de 15 minutos |
| `verificarAcessToken(token)` | Verifica assinatura, algoritmo e expiração; valida os campos esperados e consulta no Redis se o `jti` foi bloqueado |
| `bloquearToken(payload)` | Grava `bloqueado:<jti>` no Redis pelo tempo restante de vida do access token |
| `gerarRefreshToken()` | Cria o refresh token e o identificador de sessão (`idSessao`) como UUIDs |
| `armazenarRefreshToken(id, refreshToken, idSessao)` | Calcula SHA-256 do refresh token e guarda o hash em `refresh:<id>:<idSessao>` por sete dias |
| `validarRefreshToken(id, idSessao, refreshToken)` | Compara o hash recebido com o hash guardado no Redis |
| `renovarAcessToken(id, idSessao, refreshToken)` | Cria um novo access token e solicita a rotação do refresh token |
| `rotacionarRefreshToken(id, idSessao, refreshToken)` | Usa um script Lua no Redis para verificar o refresh atual e substituí-lo atomicamente pelo hash do novo refresh |
| `invalidarTokens(id, idSessao, payload)` | Bloqueia o access token e remove a chave de refresh da sessão no Redis |

A rotação atômica impede que duas requisições concorrentes usem o mesmo refresh token com sucesso: a primeira substitui o hash; a seguinte já não encontra o valor antigo.

### Exemplo do fluxo de login e refresh

1. Envie e-mail e senha para `POST http://localhost:3000/login`.
2. Guarde `acessToken`, `refreshToken` e `idSessao` retornados. O access token autoriza as chamadas protegidas.
3. Quando o access token expirar, envie `id`, `idSessao` e `refreshToken` para `POST http://localhost:3000/refresh`.
4. Guarde os novos valores `tokens.token` e `tokens.refreshToken`. A rota mantém o mesmo `idSessao`; continue enviando-o no próximo refresh.
5. O refresh token anterior deixa de ser válido após uma rotação bem-sucedida.

## 14. Redis no projeto

### O que é o Redis?

Redis é um sistema de armazenamento de dados que mantém os dados de trabalho principalmente na memória RAM. Ele oferece acesso rápido e suporta estruturas como chaves e valores, listas, conjuntos e hashes. Também permite definir um tempo de vida (TTL) para uma chave, após o qual ela expira automaticamente.

Redis pode ser configurado com persistência em disco. Portanto, "em memória" descreve seu modelo principal de acesso e desempenho; não significa que os dados necessariamente desaparecem sempre que o processo reinicia.

### Redis e PostgreSQL no projeto

| PostgreSQL | Redis |
|---|---|
| Banco relacional organizado em tabelas, linhas e colunas | Armazenamento de acesso rápido, usado aqui com chaves e valores |
| Persiste os dados cadastrais dos usuários | Mantém estado temporário relacionado a tokens e sessões |
| Armazena campos como nome, CPF, e-mail, hash da senha e data de nascimento | Armazena hashes de refresh tokens e, quando solicitado, marcadores de access tokens bloqueados |
| É consultado pelas operações de cadastro e CRUD | É consultado durante a autenticação e a renovação de tokens |

Os dois sistemas têm responsabilidades diferentes e complementares: o PostgreSQL é a fonte persistente dos dados de usuário; o Redis guarda informações de autenticação que precisam de acesso rápido e expiração automática.

### Como o Redis é usado na autenticação

#### Armazenamento e rotação de refresh tokens

No login, a aplicação gera um refresh token aleatório, calcula seu hash SHA-256 e grava o hash no Redis. O token original não é gravado nessa chave. A chave inclui o ID do usuário e o ID da sessão, e recebe TTL de sete dias.

Exemplo ilustrativo:

```text
Chave: refresh:15:abc123
Valor: <hash SHA-256 do refresh token>
TTL: 7 dias
```

Ao renovar tokens, o serviço calcula o hash do refresh token recebido e o compara ao valor armazenado. Um script Lua executado pelo Redis confere e substitui o hash numa operação atômica: o refresh anterior deixa de ser aceito e o novo passa a ser o valor válido. Isso reduz o risco de duas requisições concorrentes reutilizarem o mesmo refresh token.

#### Bloqueio de access tokens

O access token é um JWT com validade de 15 minutos. Quando `invalidarTokens` é chamado, o serviço grava no Redis o `jti` do token numa chave de bloqueio, com TTL igual ao tempo restante do JWT.

```text
Chave: bloqueado:<jti-do-token>
Valor: 1
TTL: tempo restante do access token
```

Ao validar um access token, `verificarAcessToken` consulta essa chave. Se o `jti` estiver bloqueado, a autenticação é recusada mesmo que o JWT ainda não tenha expirado.

O logout, que usa esse bloqueio, está descrito em [Logout](#logout).

## 15. Regras de negócio e decisões de segurança

### Tentativas de login

O login permite até cinco tentativas incorretas por endereço IP e, quando o e-mail pertence a uma conta existente, também por usuário. Ao atingir o limite, novas tentativas são recusadas com HTTP `429` por 15 minutos. Um login bem-sucedido limpa as falhas registradas. Requisições bloqueadas não prolongam o prazo.

Foi aceita a possibilidade de uma pessoa provocar o bloqueio temporário da conta de outra ao enviar senhas incorretas. A decisão do projeto é manter o limite atual pela proteção contra tentativas ilimitadas de adivinhar senhas, sem adicionar mecanismos mais complexos neste momento. Os detalhes de contagem e concorrência estão em [Limite de tentativas de login](#limite-de-tentativas-de-login).

### Validação de tokens e logout

Falhas de validação do access token — incluindo token sem identificador esperado, expirado ou revogado após o logout — são recusadas com HTTP `401` e mensagem genérica `Token inválido ou expirado.`. A mensagem não diferencia a causa da rejeição, para não expor detalhes internos. O logout exige um access token válido e o `idSessao`; após concluído, o mesmo access token não pode ser usado para repetir a operação.

### Acesso e exclusão de usuários

As operações individuais por ID — consulta, atualização e exclusão — são limitadas à conta do usuário autenticado. Na exclusão, um ID não positivo ou que não seja um inteiro seguro é tratado como entrada inválida (HTTP `400`). Um ID válido que não corresponde ao usuário autenticado retorna HTTP `403`, sem consultar se a conta de outra pessoa existe; essa resposta evita revelar a existência de contas alheias.

Quando o usuário exclui a própria conta, o middleware de autenticação verifica a existência do usuário no PostgreSQL em cada requisição protegida. Como a conta já não existe, o token associado a ela é recusado com HTTP `401`; assim, tentar excluir a conta novamente ou consultá-la com esse token também resulta em `401`, e não em `404`.

## 16. Como a aplicação está organizada

Os principais arquivos do backend:

| Arquivo | Responsabilidade |
|---|---|
| `src/server.ts` | Carrega o ambiente e inicia o servidor HTTP |
| `src/app.ts` | Configura o Express, o parser JSON, monta as rotas e registra o tratamento de rotas inexistentes |
| `src/routes/routesUsuario.ts` | Declara os endpoints e quais exigem autenticação |
| `src/routes/routesAuth.ts` | Declara as rotas de login, refresh e logout |
| `src/controllers/usuarioController.ts` | Recebe requisições, valida entradas e monta respostas HTTP |
| `src/controllers/authController.ts` | Recebe as requisições de login, refresh e logout e aplica o limite de tentativas |
| `src/services/usuarioService.ts` | Regras de negócio, validações e hash da senha com bcrypt |
| `src/services/authService.ts` | Fluxo de login: busca o usuário, compara a senha e gera os tokens; também renova e encerra a sessão |
| `src/services/tentativasLoginService.ts` | Conta e limita as tentativas de login no Redis |
| `src/services/TokenService.ts` | Geração, verificação, renovação e invalidação de tokens |
| `src/repositories/usuarioRepository.ts` | Consultas SQL no PostgreSQL |
| `src/middlewares/autenticar.ts` | Valida o header Bearer, o token e a existência do usuário |
| `src/middlewares/naoEncontrado.ts` | Devolve HTTP `404` para rotas inexistentes |
| `src/middlewares/tratarErro.ts` | Trata os erros de forma centralizada |
| `src/config/database.ts` | Pool de conexões PostgreSQL |
| `src/config/redis.ts` | Conexão com Redis |
| `src/testarRedis.ts` | Testa a conexão com o Redis |
| `src/interfaces/usuarioInterface.ts` | Tipo TypeScript de usuário |
| `src/interfaces/tokenInterface.ts` | Tipo do payload usado para invalidar access tokens |
| `src/utils/erros.ts` | Classes de erros de validação, conflito e não encontrado |
| `src/utils/formatarData.ts` | Formata datas para exibição em pt-BR e fuso de São Paulo |

Fluxo geral de uma requisição:

1. A rota do Express direciona a requisição ao controller.
2. Nas rotas protegidas, `autenticar` valida o access token antes do controller.
3. O controller valida os dados HTTP e chama o service.
4. O service aplica as regras de negócio e chama o repository, quando precisa do PostgreSQL.
5. O repository executa consultas parametrizadas no PostgreSQL.
6. O controller devolve o status e o JSON da resposta.
