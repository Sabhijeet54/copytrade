// services/jobs/job-queue.ts
import { prisma } from '@/lib/db/prisma';
import { OrderExecutor } from '@/services/trading/order-executor';
import { BrokerSessionManager } from '@/services/brokers/broker-session-manager';
import { BrokerFactory } from '@/services/brokers/factory';

export enum JobType {
  SYNC_HOLDINGS = 'SYNC_HOLDINGS',
  SYNC_POSITIONS = 'SYNC_POSITIONS',
  SYNC_ORDERS = 'SYNC_ORDERS',
  SYNC_BALANCE = 'SYNC_BALANCE',
  REFRESH_TOKEN = 'REFRESH_TOKEN',
  EXECUTE_SIGNAL = 'EXECUTE_SIGNAL',
  CLOSE_SIGNAL = 'CLOSE_SIGNAL',
}

export interface Job {
  id: string;
  type: JobType;
  brokerAccountId?: string;
  signalId?: string;
  payload?: Record<string, any>;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  retries: number;
  maxRetries: number;
  error?: string;
  createdAt: Date;
  executedAt?: Date;
}

/**
 * Simple in-memory job queue
 * In production, use Bull, RabbitMQ, or AWS SQS
 */
class JobQueue {
  private static instance: JobQueue;
  private jobs: Map<string, Job> = new Map();
  private processing = false;
  private processInterval: NodeJS.Timeout | null = null;

  private constructor() {}

  static getInstance(): JobQueue {
    if (!JobQueue.instance) {
      JobQueue.instance = new JobQueue();
    }
    return JobQueue.instance;
  }

  /**
   * Enqueue a job
   */
  enqueueJob(
    type: JobType,
    brokerAccountId?: string,
    signalId?: string,
    payload?: Record<string, any>
  ): string {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const job: Job = {
      id: jobId,
      type,
      brokerAccountId,
      signalId,
      payload,
      status: 'PENDING',
      retries: 0,
      maxRetries: 3,
      createdAt: new Date(),
    };

    this.jobs.set(jobId, job);

    // Start processing if not already running
    if (!this.processing) {
      this.startProcessing();
    }

    return jobId;
  }

  /**
   * Get job status
   */
  getJobStatus(jobId: string): Job | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Start processing jobs
   */
  private startProcessing(): void {
    if (this.processing) return;

    this.processing = true;
    console.log('Job queue started');

    // Process every 5 seconds
    this.processInterval = setInterval(() => {
      this.processNextJob().catch((error) => {
        console.error('Job processing error:', error);
      });
    }, 5000);
  }

  /**
   * Process next pending job
   */
  private async processNextJob(): Promise<void> {
    // Find first pending job
    let jobToProcess: Job | undefined;

    for (const [, job] of Array.from(this.jobs.entries())) {
      if (job.status === 'PENDING') {
        jobToProcess = job;
        break;
      }
    }

    if (!jobToProcess) {
      // No pending jobs, clean up completed jobs older than 1 hour
      const oneHourAgo = new Date(Date.now() - 3600000);
      for (const [jobId, job] of Array.from(this.jobs.entries())) {
        if (job.status === 'COMPLETED' && job.executedAt && job.executedAt < oneHourAgo) {
          this.jobs.delete(jobId);
        }
      }
      return;
    }

    jobToProcess.status = 'RUNNING';

    try {
      await this.executeJob(jobToProcess);
      jobToProcess.status = 'COMPLETED';
      jobToProcess.executedAt = new Date();
    } catch (error) {
      jobToProcess.error = error instanceof Error ? error.message : 'Unknown error';
      jobToProcess.retries++;

      if (jobToProcess.retries < jobToProcess.maxRetries) {
        jobToProcess.status = 'PENDING';
      } else {
        jobToProcess.status = 'FAILED';
        jobToProcess.executedAt = new Date();
      }
    }
  }

  /**
   * Execute a job based on its type
   */
  private async executeJob(job: Job): Promise<void> {
    switch (job.type) {
      case JobType.SYNC_HOLDINGS:
        if (!job.brokerAccountId) throw new Error('brokerAccountId required');
        await this.syncHoldings(job.brokerAccountId);
        break;

      case JobType.SYNC_POSITIONS:
        if (!job.brokerAccountId) throw new Error('brokerAccountId required');
        await this.syncPositions(job.brokerAccountId);
        break;

      case JobType.SYNC_ORDERS:
        if (!job.brokerAccountId) throw new Error('brokerAccountId required');
        await OrderExecutor.syncOrderStatus(job.brokerAccountId);
        break;

      case JobType.SYNC_BALANCE:
        if (!job.brokerAccountId) throw new Error('brokerAccountId required');
        await this.syncBalance(job.brokerAccountId);
        break;

      case JobType.REFRESH_TOKEN:
        if (!job.brokerAccountId) throw new Error('brokerAccountId required');
        await this.refreshToken(job.brokerAccountId);
        break;

      case JobType.EXECUTE_SIGNAL:
        if (!job.signalId) throw new Error('signalId required');
        const { CopyTradeExecutor } = await import('@/services/trading/copy-trade-executor');
        await CopyTradeExecutor.executeSignalForSubscribers(job.signalId);
        break;

      case JobType.CLOSE_SIGNAL:
        if (!job.signalId) throw new Error('signalId required');
        const { CopyTradeExecutor: CTE } = await import('@/services/trading/copy-trade-executor');
        await CTE.closeSignalTrades(job.signalId);
        break;

      default:
        throw new Error(`Unknown job type: ${job.type}`);
    }
  }

  /**
   * Sync holdings from broker
   */
  private async syncHoldings(brokerAccountId: string): Promise<void> {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) return;

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();
      const holdings = await adapter.getHoldings();

      // Clear existing holdings
      await prisma.holding.deleteMany({ where: { brokerAccountId } });

      // Create new holdings
      for (const holding of holdings) {
        await prisma.holding.create({
          data: {
            brokerAccountId,
            symbol: holding.symbol,
            quantity: Math.floor(holding.quantity),
            averagePrice: holding.averagePrice,
            currentPrice: holding.currentPrice,
            value: holding.value,
          },
        });
      }

      // Log sync
      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'HOLDINGS',
          status: 'SUCCESS',
          itemsCount: holdings.length,
        },
      });
    } catch (error) {
      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'HOLDINGS',
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
      throw error;
    }
  }

  /**
   * Sync positions from broker
   */
  private async syncPositions(brokerAccountId: string): Promise<void> {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) return;

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();
      const positions = await adapter.getPositions();

      // Clear existing positions
      await prisma.position.deleteMany({ where: { brokerAccountId } });

      // Create new positions
      for (const position of positions) {
        await prisma.position.create({
          data: {
            brokerAccountId,
            symbol: position.symbol,
            quantity: Math.floor(position.quantity),
            averagePrice: position.averagePrice,
            currentPrice: position.currentPrice,
            PnL: position.pnl,
            PnLPercentage: position.pnlPercentage,
          },
        });
      }

      // Log sync
      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'POSITIONS',
          status: 'SUCCESS',
          itemsCount: positions.length,
        },
      });
    } catch (error) {
      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'POSITIONS',
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
      throw error;
    }
  }

  /**
   * Sync balance from broker
   */
  private async syncBalance(brokerAccountId: string): Promise<void> {
    try {
      const brokerData = await BrokerSessionManager.getBrokerAccountWithCredentials(
        brokerAccountId
      );

      if (!brokerData) return;

      const adapter = BrokerFactory.createAdapter(
        brokerData.brokerAccount.brokerType,
        brokerData.credentials
      );

      await adapter.connect();
      const funds = await adapter.getFunds();

      await prisma.brokerAccount.update({
        where: { id: brokerAccountId },
        data: { balance: funds.balance },
      });

      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'BALANCE',
          status: 'SUCCESS',
        },
      });
    } catch (error) {
      await prisma.brokerSyncLog.create({
        data: {
          brokerAccountId,
          syncType: 'BALANCE',
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
      throw error;
    }
  }

  /**
   * Refresh broker session token
   */
  private async refreshToken(brokerAccountId: string): Promise<void> {
    try {
      const session = await BrokerSessionManager.getSession(brokerAccountId);

      if (!session || !session.isExpired) {
        return;
      }

      // Token refresh logic depends on broker
      // For now, log that token needs refresh
      console.log(`Token refresh needed for broker account ${brokerAccountId}`);

      // In production, implement broker-specific token refresh logic
    } catch (error) {
      console.error('Token refresh failed:', error);
      throw error;
    }
  }

  /**
   * Shutdown job queue
   */
  shutdown(): void {
    if (this.processInterval) {
      clearInterval(this.processInterval);
      this.processInterval = null;
    }
    this.processing = false;
    console.log('Job queue shutdown');
  }
}

export default JobQueue.getInstance();
