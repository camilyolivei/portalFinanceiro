import { Router } from 'express';
import { AuthController } from '../controllers/authController.js';
import { autenticar } from '../middlewares/autenticar.js';
import { limitarTentativasLogin } from '../middlewares/limitarTentativasLogin.js';

const router = Router();
const authController = new AuthController();

// Rotas públicas
router.post('/login',limitarTentativasLogin, authController.login);
router.post('/refresh', authController.refresh);

// Rota protegida
router.post('/logout',autenticar, authController.logout);


export default router;