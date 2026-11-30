import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from './prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}
  async register(input: { name: string; email: string; password: string }) {
    const email = input.email.toLowerCase().trim();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Email already registered');
    const user = await this.prisma.user.create({
      data: { name: input.name.trim(), email, passwordHash: await bcrypt.hash(input.password, 12) },
      select: { id: true, name: true, email: true },
    });
    return this.issue(user);
  }
  async login(input: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase().trim() } });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) throw new UnauthorizedException('Email or password is incorrect');
    return this.issue({ id: user.id, name: user.name, email: user.email });
  }
  private issue(user: { id: string; name: string; email: string }) {
    return { accessToken: this.jwt.sign({ sub: user.id, email: user.email }), user };
  }
}
