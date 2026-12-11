
import { Router } from 'express';
import { UsuarioController } from '../controllers/usuarioController.js';

const router = Router();

const usuarioController = new UsuarioController();

router.post('/', usuarioController.cadastrar);
router.get('/', usuarioController.lerUsuarios);

export default router;
