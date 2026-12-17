import { Global, Module } from '@nestjs/common';
// rawasi:feature accounts
import { Public } from '@rawasi/nest-auth';
// rawasi:end accounts
import { createHealthController } from '@rawasi/nest-common';
import { PrismaService } from './prisma.service';

/** One client for the whole process: repositories, transactions and the readiness check. */
const prisma = new PrismaService();

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: prisma }],
  exports: [PrismaService],
  // GET /health (alive) and /health/ready (the database answers), open to the load balancer.
  controllers: [
    createHealthController({
      // rawasi:feature accounts
      decorators: [Public()],
      // rawasi:end accounts
      checks: { database: () => prisma.$queryRaw`SELECT 1` },
    }),
  ],
})
export class DatabaseModule {}
