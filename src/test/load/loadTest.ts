import request from 'supertest';
import app from '../../app';
import { prisma } from '../../common/database';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

interface LoadTestResult {
  endpoint: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  errors: string[];
}

class LoadTester {
  private results: LoadTestResult[] = [];

  async runLoadTest() {
    console.log('🚀 Starting Load Tests...\n');

    // Test reports endpoint (most likely to be hit frequently)
    await this.testReportsEndpoint();
    
    // Test payroll runs endpoint
    await this.testPayrollRunsEndpoint();
    
    // Test employee endpoint
    await this.testEmployeesEndpoint();

    this.printResults();
  }

  private async testReportsEndpoint() {
    console.log('📊 Testing Reports Endpoint...');
    
    const testUser = await this.createTestUser();
    const authToken = await this.getAuthToken(testUser.email);

    const results = await this.runConcurrentRequests(
      '/reports/payroll-summary',
      'GET',
      { headers: { Authorization: `Bearer ${authToken}` } },
      50 // 50 concurrent requests
    );

    this.results.push({
      endpoint: 'GET /reports/payroll-summary',
      ...results,
    });
  }

  private async testPayrollRunsEndpoint() {
    console.log('💰 Testing Payroll Runs Endpoint...');
    
    const testUser = await this.createTestUser();
    const authToken = await this.getAuthToken(testUser.email);

    const results = await this.runConcurrentRequests(
      '/payroll/runs',
      'GET',
      { headers: { Authorization: `Bearer ${authToken}` } },
      30 // 30 concurrent requests
    );

    this.results.push({
      endpoint: 'GET /payroll/runs',
      ...results,
    });
  }

  private async testEmployeesEndpoint() {
    console.log('👥 Testing Employees Endpoint...');
    
    const testUser = await this.createTestUser();
    const authToken = await this.getAuthToken(testUser.email);

    const results = await this.runConcurrentRequests(
      '/employees',
      'GET',
      { headers: { Authorization: `Bearer ${authToken}` } },
      40 // 40 concurrent requests
    );

    this.results.push({
      endpoint: 'GET /employees',
      ...results,
    });
  }

  private async runConcurrentRequests(
    endpoint: string,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    options: any,
    concurrency: number
  ): Promise<Omit<LoadTestResult, 'endpoint'>> {
    const startTime = Date.now();
    const responseTimes: number[] = [];
    const errors: string[] = [];
    let successfulRequests = 0;
    let failedRequests = 0;

    const promises = Array.from({ length: concurrency }, async () => {
      const requestStart = Date.now();
      
      try {
        let response;
        switch (method) {
          case 'GET':
            response = await request(app).get(endpoint).set(options.headers || {});
            break;
          case 'POST':
            response = await request(app).post(endpoint).set(options.headers || {}).send(options.body || {});
            break;
          case 'PUT':
            response = await request(app).put(endpoint).set(options.headers || {}).send(options.body || {});
            break;
          case 'DELETE':
            response = await request(app).delete(endpoint).set(options.headers || {});
            break;
        }

        const responseTime = Date.now() - requestStart;
        responseTimes.push(responseTime);

        if (response.status >= 200 && response.status < 300) {
          successfulRequests++;
        } else {
          failedRequests++;
          errors.push(`Status ${response.status}: ${response.body.error || 'Unknown error'}`);
        }
      } catch (error) {
        const responseTime = Date.now() - requestStart;
        responseTimes.push(responseTime);
        failedRequests++;
        errors.push(`Request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    });

    await Promise.all(promises);

    const totalTime = Date.now() - startTime;
    const averageResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
    const minResponseTime = Math.min(...responseTimes);
    const maxResponseTime = Math.max(...responseTimes);

    return {
      totalRequests: concurrency,
      successfulRequests,
      failedRequests,
      averageResponseTime: Math.round(averageResponseTime),
      minResponseTime,
      maxResponseTime,
      errors: [...new Set(errors)], // Remove duplicates
    };
  }

  private async createTestUser() {
    const email = `loadtest-${Date.now()}@example.com`;
    
    return await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash('password123', 10),
        role: UserRole.HR,
      },
    });
  }

  private async getAuthToken(email: string): Promise<string> {
    const response = await request(app)
      .post('/auth/login')
      .send({
        email,
        password: 'password123',
      });

    return response.body.data.token;
  }

  private printResults() {
    console.log('\n📈 Load Test Results:');
    console.log('=' .repeat(80));

    this.results.forEach(result => {
      console.log(`\n🔗 ${result.endpoint}`);
      console.log(`   Total Requests: ${result.totalRequests}`);
      console.log(`   Successful: ${result.successfulRequests} (${((result.successfulRequests / result.totalRequests) * 100).toFixed(1)}%)`);
      console.log(`   Failed: ${result.failedRequests} (${((result.failedRequests / result.totalRequests) * 100).toFixed(1)}%)`);
      console.log(`   Average Response Time: ${result.averageResponseTime}ms`);
      console.log(`   Min Response Time: ${result.minResponseTime}ms`);
      console.log(`   Max Response Time: ${result.maxResponseTime}ms`);
      
      if (result.errors.length > 0) {
        console.log(`   Errors:`);
        result.errors.forEach(error => {
          console.log(`     - ${error}`);
        });
      }
    });

    console.log('\n✅ Load tests completed!');
  }
}

// Run load test if this file is executed directly
if (require.main === module) {
  const loadTester = new LoadTester();
  
  loadTester.runLoadTest()
    .then(() => {
      console.log('\n🎉 All load tests completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Load tests failed:', error);
      process.exit(1);
    });
}

export { LoadTester };
