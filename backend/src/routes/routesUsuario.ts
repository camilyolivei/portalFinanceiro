
import { Router } from 'express';
import { UsuarioController } from '../controllers/usuarioController.js';
import { autenticar } from '../middlewares/autenticar.js';
const router = Router();

const usuarioController = new UsuarioController();

// Rotas públicas
router.post('/', usuarioController.cadastrar);
router.post('/login', usuarioController.login);

// Rotas protegidas
router.get('/', autenticar, usuarioController.lerUsuarios);
router.get('/buscar', autenticar, usuarioController.buscarUsuariosPorNome);
router.get('/:id', autenticar, usuarioController.lerUmUsuario);
router.patch('/:id', autenticar, usuarioController.atualizarUsuario);
router.delete('/:id', autenticar, usuarioController.deletarUsuario);
router.post('/refresh', usuarioController.refresh);

export default router;
