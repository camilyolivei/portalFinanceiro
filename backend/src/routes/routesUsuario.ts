import { Router } from 'express';
import { controllerCadastrarUsuario } from '../controllers/controllerUsuario.js';
import { controllerLerUsuarios } from '../controllers/controllerUsuario.js';

const router = Router();

router.post('/', controllerCadastrarUsuario);
router.get('/',controllerLerUsuarios)

export default router;