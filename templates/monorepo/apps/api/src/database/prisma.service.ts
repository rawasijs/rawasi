import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaClient, type Prisma } from '../generated/prisma';
import { engine, serverProblem } from './engine';

/** The client or a transaction (`prisma.$transaction(async (tx) => …)`): repositories accept both. */
export type Db = PrismaClient | Prisma.TransactionClient;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(options: Prisma.PrismaClientOptions = {}) {
    super({
      // A transaction that waited for a lock reads what is true now, as PostgreSQL's do. MySQL's
      // own default shows it what was true at its first read.
      ...(engine() === 'mysql' ? { transactionOptions: { isolationLevel: 'ReadCommitted' } } : {}),
      ...options,
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    const problem = await serverProblem(this);
    if (problem) new Logger(PrismaService.name).warn(problem);
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
