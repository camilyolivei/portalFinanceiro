import type{ Request, Response } from "express";

export function naoEncontrado(
    req: Request,
    res: Response
): void {
    res.status(404).json({
        mensagem: "Rota não encontrada."
    });
}