#!/bin/bash

# Test script for Payroll API
# This script sets up the test environment and runs all tests

set -e

echo "🧪 Starting Payroll API Test Suite"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    print_error "Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    print_error "docker-compose is not installed. Please install docker-compose and try again."
    exit 1
fi

# Function to wait for service to be ready
wait_for_service() {
    local service_name=$1
    local port=$2
    local max_attempts=30
    local attempt=1

    print_status "Waiting for $service_name to be ready on port $port..."

    while [ $attempt -le $max_attempts ]; do
        if nc -z localhost $port 2>/dev/null; then
            print_success "$service_name is ready!"
            return 0
        fi

        echo -n "."
        sleep 2
        attempt=$((attempt + 1))
    done

    print_error "$service_name failed to start within expected time"
    return 1
}

# Function to cleanup on exit
cleanup() {
    print_status "Cleaning up test environment..."
    docker-compose -f docker-compose.test.yml down -v
    print_success "Cleanup completed"
}

# Set trap to cleanup on script exit
trap cleanup EXIT

# Start test services
print_status "Starting test database and Redis..."
docker-compose -f docker-compose.test.yml up -d

# Wait for services to be ready
wait_for_service "PostgreSQL" 5433
wait_for_service "Redis" 6380

# Run database migrations
print_status "Running database migrations..."
npm run db:migrate:deploy

# Run database seeding
print_status "Seeding test database..."
npm run db:seed

# Run tests
print_status "Running unit tests..."
npm run test -- --testPathPattern="unit|\.test\." --coverage

print_status "Running integration tests..."
npm run test -- --testPathPattern="integration" --coverage

print_status "Running load tests..."
npm run test -- --testPathPattern="load" --coverage

# Check test results
if [ $? -eq 0 ]; then
    print_success "All tests passed! 🎉"
    
    # Display coverage summary
    print_status "Coverage Summary:"
    if [ -f "coverage/lcov-report/index.html" ]; then
        print_success "Coverage report generated: coverage/lcov-report/index.html"
    fi
    
    # Run load test script
    print_status "Running load test script..."
    npx ts-node src/test/load/loadTest.ts
    
    print_success "Test suite completed successfully!"
    exit 0
else
    print_error "Some tests failed. Please check the output above."
    exit 1
fi
