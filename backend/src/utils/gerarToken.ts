import jwt from 'jsonwebtoken';
import Redis from 'ioredis';

export const gerarToken = (id:number)=>{
    const secret = process.env.JWT_SECRET;

    if(!secret){
        throw new Error('JWT_SECRET não configurado.');
    }
    const token = jwt.sign(
        {},
        secret,
        {
            algorithm: 'HS256',
            subject: String(id),
            expiresIn: '1h'
        }
    )
    return token
}
