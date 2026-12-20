import express from 'express';
import routesUsuario from './routes/routesUsuario.js';
import routesAuth from './routes/routesAuth.js';
import { tratarErro } from './middlewares/tratarErro.js';

export const app = express();

app.use(express.json());

app.use('/', routesUsuario);
app.use('/auth', routesAuth);

// Tratamento centralizado de erros
app.use(tratarErro);