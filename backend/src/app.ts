import express from 'express';
import routesUsuario from './routes/routesUsuario.js'

export const app = express();
app.use(express.json())

app.use('/usuarios',routesUsuario)
