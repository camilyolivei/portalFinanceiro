import { Router } from 'express';
import { AuthController } from '../controllers/authController.js';

const router = Router();
const authController = new AuthController();

// Rotas públicas
router.post('/login', authController.login);
router.post('/refresh', authController.refresh);


export default router;