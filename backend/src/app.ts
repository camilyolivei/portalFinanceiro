import express from 'express';
import routesUsuario from './routes/routesUsuario.js';
import routesAuth from './routes/routesAuth.js';
import { tratarErro } from './middlewares/tratarErro.js';

export const app = express();
app.use(express.json({ limit: '100kb' }));

app.use('/', routesUsuario);
app.use('/', routesAuth);

// Tratamento centralizado de erros
app.use(tratarErro);