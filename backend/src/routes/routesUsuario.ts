
import { Router } from 'express';
import { UsuarioController } from '../controllers/usuarioController.js';

const router = Router();

const usuarioController = new UsuarioController();

router.post('/', usuarioController.cadastrar);
router.get('/', usuarioController.lerUsuarios);
router.get('/buscar', usuarioController.buscarUsuariosPorNome);
router.get('/:id',usuarioController.lerUmUsuario)
router.patch('/:id', usuarioController.atualizarUsuario);
router.delete('/:id',usuarioController.deletarUsuario);
router.post('/login',usuarioController.login)

export default router;
