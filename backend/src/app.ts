import express from "express";
import routesUsuario from "./routes/routesUsuario.js";
import routesAuth from "./routes/routesAuth.js";
import { tratarErro } from "./middlewares/tratarErro.js";
import { naoEncontrado } from "./middlewares/naoEncontrado.js";

export const app = express();

app.use(express.json({ limit: "100kb" }));

// Rotas
app.use("/", routesUsuario);
app.use("/", routesAuth);

// Tratamento de rotas inexistentes (404)
app.use(naoEncontrado);

// Tratamento centralizado de erros
app.use(tratarErro);
