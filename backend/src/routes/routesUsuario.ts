import { Router } from 'express';
import { controllerCadastrarUsuario } from '../controllers/controllerUsuario.js';

const router = Router();

router.post('/', controllerCadastrarUsuario);

export default router;