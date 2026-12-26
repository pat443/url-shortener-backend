import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Click } from './click.entity';
import { ClicksRepository } from './clicks.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Click])],
  providers: [ClicksRepository],
  exports: [ClicksRepository],
})
export class ClicksModule {}
