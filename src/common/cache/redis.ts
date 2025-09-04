import { createClient, RedisClientType } from 'redis';
import { config } from '../config';
import { logger } from '../logger';

class RedisCache {
  private client: RedisClientType;
  private isConnected = false;

  constructor() {
    this.client = createClient({
      socket: {
        host: config.redis.host,
        port: config.redis.port,
      },
      password: config.redis.password,
      database: config.redis.db,
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      logger.info('Redis client connected');
      this.isConnected = true;
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });

    this.client.on('error', (error) => {
      logger.error({ error: error.message }, 'Redis client error');
      this.isConnected = false;
    });

    this.client.on('end', () => {
      logger.info('Redis client disconnected');
      this.isConnected = false;
    });
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      try {
        await this.client.connect();
      } catch (error) {
        logger.error({ error: error instanceof Error ? error.message : 'Unknown error' }, 'Failed to connect to Redis');
        throw error;
      }
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      if (!this.isConnected) {
        logger.warn({ key }, 'Redis not connected, skipping cache get');
        return null;
      }

      const value = await this.client.get(key);
      if (value) {
        logger.debug({ key }, 'Cache hit');
        return JSON.parse(value) as T;
      }
      
      logger.debug({ key }, 'Cache miss');
      return null;
    } catch (error) {
      logger.error({ 
        key, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis get error');
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds = 3600): Promise<void> {
    try {
      if (!this.isConnected) {
        logger.warn({ key }, 'Redis not connected, skipping cache set');
        return;
      }

      await this.client.setEx(key, ttlSeconds, JSON.stringify(value));
      logger.debug({ key, ttlSeconds }, 'Cache set');
    } catch (error) {
      logger.error({ 
        key, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis set error');
    }
  }

  async setex(key: string, ttlSeconds: number, value: any): Promise<void> {
    return this.set(key, value, ttlSeconds);
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      if (!this.isConnected) {
        logger.warn({ pattern }, 'Redis not connected, skipping keys');
        return [];
      }

      return await this.client.keys(pattern);
    } catch (error) {
      logger.error({ 
        pattern, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis keys error');
      return [];
    }
  }

  async del(...keys: string[]): Promise<number> {
    try {
      if (!this.isConnected) {
        logger.warn({ keys }, 'Redis not connected, skipping cache delete');
        return 0;
      }

      return await this.client.del(keys);
    } catch (error) {
      logger.error({ 
        keys, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis delete error');
      return 0;
    }
  }


  async delPattern(pattern: string): Promise<void> {
    try {
      if (!this.isConnected) {
        logger.warn({ pattern }, 'Redis not connected, skipping cache pattern delete');
        return;
      }

      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(keys);
        logger.debug({ pattern, keysCount: keys.length }, 'Cache pattern deleted');
      }
    } catch (error) {
      logger.error({ 
        pattern, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis pattern delete error');
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      if (!this.isConnected) {
        return false;
      }

      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error({ 
        key, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis exists error');
      return false;
    }
  }

  isHealthy(): boolean {
    return this.isConnected;
  }

  async info(section?: string): Promise<string> {
    try {
      if (!this.isConnected) {
        logger.warn({ section }, 'Redis not connected, skipping info');
        return '';
      }

      return await this.client.info(section);
    } catch (error) {
      logger.error({ 
        section, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis info error');
      return '';
    }
  }

  async quit(): Promise<void> {
    await this.disconnect();
  }

  async flushall(): Promise<void> {
    try {
      if (!this.isConnected) {
        logger.warn('Redis not connected, skipping flushall');
        return;
      }

      await this.client.flushAll();
      logger.debug('Redis cache flushed');
    } catch (error) {
      logger.error({ 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }, 'Redis flushall error');
    }
  }
}

// Singleton instance
export const redisCache = new RedisCache();
export const redis = redisCache;

// Initialize connection
redisCache.connect().catch((error) => {
  logger.error({ error: error instanceof Error ? error.message : 'Unknown error' }, 'Failed to initialize Redis connection');
});

// Graceful shutdown
process.on('beforeExit', async () => {
  await redisCache.disconnect();
});
