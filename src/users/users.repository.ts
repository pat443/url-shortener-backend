import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from './user.entity';

@Injectable()
export class UsersRepository {
  constructor(@InjectRepository(User) private readonly repository: Repository<User>) {}

  findById(id: string): Promise<User | null> {
    return this.repository.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repository.findOne({ where: { email: email.trim().toLowerCase() } });
  }

  async createUser(data: { email: string; passwordHash: string; role: UserRole }): Promise<User> {
    const user = this.repository.create({
      email: data.email.trim().toLowerCase(),
      passwordHash: data.passwordHash,
      role: data.role,
    });
    return this.repository.save(user);
  }

  async updateUser(user: User, changes: Partial<Pick<User, 'passwordHash' | 'role'>>): Promise<User> {
    const merged = this.repository.merge(user, changes);
    return this.repository.save(merged);
  }
}
