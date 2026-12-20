import { Router } from 'express';
import { UsuarioController } from '../controllers/usuarioController.js';
import { autenticar } from '../middlewares/autenticar.js';

const router = Router();
const usuarioController = new UsuarioController();

// Rota pública
router.post('/', usuarioController.cadastrar);

// Rotas protegidas
router.get('/usuarios', autenticar, usuarioController.lerUsuarios);
router.get('/usuarios/buscar', autenticar, usuarioController.buscarUsuariosPorNome);
router.get('/usuarios/:id', autenticar, usuarioController.lerUmUsuario);
router.patch('/usuarios/:id', autenticar, usuarioController.atualizarUsuario);
router.delete('/usuarios/:id', autenticar, usuarioController.deletarUsuario);

export default router;