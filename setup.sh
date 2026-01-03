#!/bin/bash

# InventoryMate Dashboard Setup Script
# This script sets up and runs the inventory dashboard application

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 InventoryMate Dashboard Setup${NC}"
echo "========================================"

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo -e "\n${YELLOW}📋 Checking prerequisites...${NC}"

if ! command_exists node; then
    echo -e "${RED}❌ Node.js is not installed. Please install Node.js 18+ first.${NC}"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js version 18+ is required. Current version: $(node -v)${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Node.js is installed ($(node -v))${NC}"

# Install backend dependencies
echo -e "\n${YELLOW}📦 Installing backend dependencies...${NC}"
cd backend
npm install
cd ..

# Install frontend dependencies
echo -e "\n${YELLOW}📦 Installing frontend dependencies...${NC}"
cd frontend
npm install
cd ..

# Create environment file if it doesn't exist
if [ ! -f .env ]; then
    echo -e "\n${YELLOW}⚙️  Creating environment configuration...${NC}"
    cat > .env << 'EOF'
# JWT Secret - Change this in production!
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Server Port
PORT=3001
EOF
    echo -e "${GREEN}✅ Created .env file${NC}"
fi

echo -e "\n${GREEN}✅ Setup completed successfully!${NC}"
echo ""
echo -e "${GREEN}🎉 To start the application:${NC}"
echo "   1. Start backend:  cd backend && npm start"
echo "   2. Start frontend: cd frontend && npm run dev"
echo "   3. Open: http://localhost:5173"
echo ""
echo -e "${YELLOW}📝 Note: The backend uses SQLite and will create 'store.db' automatically.${NC}"
echo ""
