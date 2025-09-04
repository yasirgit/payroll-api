export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RequestWithUser extends Express.Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export interface RequestWithRequestId extends Express.Request {
  requestId: string;
}

export type Environment = 'development' | 'staging' | 'production';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl?: boolean;
}

export interface RedisConfig {
  host: string;
  port: number;
  password?: string | undefined;
  db?: number;
}

export interface AppConfig {
  port: number;
  environment: Environment;
  jwtSecret: string;
  jwtExpiresIn: string;
  database: DatabaseConfig;
  redis: RedisConfig;
  corsOrigin: string;
  logLevel: string;
}
