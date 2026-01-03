# InventoryMate - Store Dashboard

A modern, full-stack inventory management dashboard for small stores. Built with React, Node.js, Express, and SQLite.

## Features

- **User Authentication**: Secure login and registration system with JWT tokens
- **Dashboard Overview**: View key metrics like total products, inventory value, and low stock alerts
- **Product Management**: Add, edit, view, and delete products with full CRUD operations
- **Search & Filter**: Search products by name, SKU, or description
- **Pagination**: Efficient navigation through large product lists
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Real-time Updates**: Instant feedback with toast notifications
- **Data Persistence**: All data saved to SQLite database

## Tech Stack

### Frontend
- React 18 with Vite
- React Router for navigation
- Tailwind CSS for styling
- Axios for API requests
- Lucide React for icons

### Backend
- Node.js with Express
- SQLite with better-sqlite3
- JWT for authentication
- bcryptjs for password hashing
- express-validator for input validation

## Getting Started

### Prerequisites
- Node.js 18 or higher
- npm or yarn

### Installation

1. Clone or navigate to the project directory:
   ```bash
   cd inventory-dashboard
   ```

2. Run the setup script to install dependencies:
   ```bash
   chmod +x setup.sh
   ./setup.sh
   ```

3. Or install dependencies manually:
   ```bash
   # Install backend dependencies
   cd backend
   npm install
   cd ..

   # Install frontend dependencies
   cd frontend
   npm install
   cd ..
   ```

### Running the Application

1. Start the backend server (in one terminal):
   ```bash
   cd backend
   npm start
   ```
   The server will run on http://localhost:3001

2. Start the frontend development server (in another terminal):
   ```bash
   cd frontend
   npm run dev
   ```
   The app will open on http://localhost:5173

3. Open your browser and navigate to http://localhost:5173

### First Time Setup

1. Click "Create one now" on the login page
2. Fill in your details and create an account
3. You'll be automatically logged in and redirected to the dashboard

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and get JWT token
- `GET /api/auth/me` - Get current user profile (requires auth)

### Products
- `GET /api/products` - Get all products (with pagination & search)
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create new product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `GET /api/products/stats/overview` - Get dashboard statistics

## Database Schema

### Users Table
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key, auto-increment |
| email | TEXT | Unique user email |
| password | TEXT | Hashed password |
| name | TEXT | User's display name |
| created_at | DATETIME | Creation timestamp |

### Products Table
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key, auto-increment |
| name | TEXT | Product name |
| sku | TEXT | Unique product SKU |
| price | REAL | Product price |
| quantity | INTEGER | Stock quantity |
| category | TEXT | Product category |
| description | TEXT | Optional description |
| created_at | DATETIME | Creation timestamp |
| updated_at | DATETIME | Last update timestamp |

## Project Structure

```
inventory-dashboard/
├── backend/
│   ├── server.js          # Express server entry point
│   ├── database.js        # SQLite database setup
│   ├── middleware/
│   │   └── auth.js        # JWT authentication middleware
│   └── routes/
│       ├── auth.js        # Authentication routes
│       └── products.js    # Product management routes
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── context/       # React context providers
│   │   ├── pages/         # Page components
│   │   └── services/      # API service layer
│   ├── vite.config.js     # Vite configuration
│   └── tailwind.config.js # Tailwind CSS configuration
├── setup.sh               # Setup script
└── README.md              # This file
```

## Environment Variables

Create a `.env` file in the root directory:

```env
# JWT Secret - CHANGE THIS IN PRODUCTION!
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Server Port
PORT=3001
```

## Default Categories

The system comes with these default product categories:
- General
- Electronics
- Clothing
- Food & Beverages
- Home & Garden
- Sports & Outdoors
- Books & Media
- Other

## Security Features

- Passwords are hashed using bcrypt
- JWT tokens expire after 24 hours
- All API endpoints (except auth) require authentication
- Input validation on all forms
- SQL injection protection via prepared statements

## Development

### Running in Development Mode

```bash
# Backend with hot reload
cd backend
npm run dev

# Frontend with hot reload
cd frontend
npm run dev
```

### Building for Production

```bash
cd frontend
npm run build
```

The build output will be in the `frontend/dist` directory.

## License

MIT License - Feel free to use this project for your own purposes.

## Support

For issues or questions, please open a GitHub issue.
