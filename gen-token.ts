import { JwtService } from '@nestjs/jwt';

const jwt = new JwtService({ secret: process.env.JWT_SECRET });
console.log(jwt.sign({ sub: 'test-user', papel: 1 }, { expiresIn: '1h' }));