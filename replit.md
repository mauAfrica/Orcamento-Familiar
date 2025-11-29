# Family Budget Management Application

## Overview

This is a family budget management application designed to help users track their finances by uploading bank statement CSV files, categorizing transactions, and associating them with creditors and debtors (entities). The application provides a dashboard with financial insights, transaction management, entity management, monthly budgets, and report export capabilities.

**Primary Language**: Portuguese (Angola)

**Core Purpose**: Enable families to manage their budget by importing bank transactions, automatically recognizing entities through pattern matching, tracking spending against monthly budgets, and generating financial reports.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes

### November 2025
- **Multi-Currency Accounts**: Added accounts management with support for bank (bancário) and cash (numerário) account types, with multiple currencies (EUR, USD, GBP, CHF, BRL)
- **Manual Transaction CRUD**: Full transaction creation, editing, and deletion with inline entity creation during transaction entry
- **Inline Entity Creation**: Ability to create new entities directly from the transaction form without leaving the dialog
- **Database Persistence**: Migrated from in-memory storage to PostgreSQL with Drizzle ORM
- **Category System**: Added expense categories with default Portuguese categories (Casa, Alimentação, Transportes, Saúde, Lazer, Educação, Serviços, Compras, Outros)
- **Monthly Budgets**: Implemented budget tracking per category with progress bars, warnings at 80%, and alerts when exceeded
- **Report Export**: Added PDF and Excel export functionality for transactions and budgets with date filtering
- **Dynamic Account Balances**: Account balances are now calculated from transactions (initial + income - expenses) with a "Recalculate Balances" button to manually refresh
- **Dashboard Category Chart**: Monthly expenses chart now shows stacked bars with different colors per category using `/api/stats/monthly-category` endpoint
- **Reports "All Months" Option**: Added "Todos os meses" option in the month selector for viewing transactions/budgets across the entire year
- **Grouped Reports by Category**: Reports page shows transactions grouped by category with totals (income/expenses) per category
- **Efficient Budget Fetching**: Added `/api/budgets/year/:year` endpoint for fetching all budgets for a year in a single request

## System Architecture

### Frontend Architecture

**Framework**: React 18+ with TypeScript running on Vite

**UI Component System**: Shadcn UI (New York variant) with Radix UI primitives
- Uses Tailwind CSS for styling with custom design tokens
- Material Design-inspired components for data-heavy interfaces
- Design references from Linear, Stripe, and Notion for clean data presentation
- Custom CSS variables for theme management (light/dark mode support)

**State Management**: 
- TanStack React Query (v5) for server state and API caching
- Local React state for UI-specific interactions
- Custom query client with infinite stale time and no automatic refetching

**Routing**: Wouter (lightweight client-side routing)

**Pages**:
- `/` - Dashboard with financial overview charts
- `/movimentos` - Transaction list and management with manual CRUD
- `/contas` - Multi-currency account management (bank/cash)
- `/entidades` - Entity (creditor/debtor) management with pattern matching
- `/categorias` - Category management with icons and colors
- `/orcamentos` - Monthly budget management with progress tracking
- `/relatorios` - Report generation and export (PDF/Excel)
- `/carregar` - CSV file upload for bank statements

**Key Design Decisions**:
- Typography: Inter font family via Google Fonts CDN for clarity
- Spacing system: Tailwind units (2, 4, 6, 8, 12, 16) for consistency
- Monospaced numbers (tabular-nums) for financial amounts
- Angolan locale (pt-AO) for currency (AOA) and date formatting
- Progressive disclosure pattern for complex features

### Backend Architecture

**Runtime**: Node.js with TypeScript (ES Modules)

**Framework**: Express.js for HTTP server

**API Design**: RESTful JSON API with the following endpoints:
- `/api/categories` - CRUD operations for expense categories
- `/api/entities` - CRUD operations for creditors/debtors
- `/api/transactions` - Transaction management and bulk CSV uploads
- `/api/budgets` - Monthly budget management
- `/api/stats/*` - Dashboard statistics and summaries

**Data Validation**: Zod schemas with drizzle-zod integration for type-safe validation

**Key Design Decisions**:
- DatabaseStorage class for PostgreSQL persistence
- Pattern-based entity recognition for automatic transaction categorization
- Multi-format date parsing (ISO, DD/MM/YYYY, DD-MM-YYYY) for Portuguese bank statements
- Bulk transaction creation support for CSV imports
- Budget creates or updates existing budget for same category/month

### Data Storage

**Database**: PostgreSQL via Neon serverless driver (@neondatabase/serverless)

**ORM**: Drizzle ORM with TypeScript schema definitions

**Schema Structure**:
1. **Categories Table**: Expense categories
   - ID (varchar, primary key)
   - Name (text)
   - Icon (text) - lucide icon name
   - Color (text) - hex color code

2. **Accounts Table**: Bank accounts and cash
   - ID (varchar, primary key)
   - Name (text)
   - Type (text enum: "bancário" or "numerário")
   - Currency (text, default: "AOA") - supports AOA, USD, EUR, GBP, CHF, BRL, ZAR, CNY, JPY
   - Description (text, optional)
   - Balance (real/float, default: 0)

3. **Entities Table**: Stores creditors and debtors
   - ID (varchar, primary key)
   - Name (text)
   - Type (text enum: "credor" or "devedor")
   - Patterns (text array) - for automatic transaction matching
   - Category ID (varchar, foreign key to categories)

4. **Transactions Table**: Bank movements
   - ID (varchar, primary key)
   - Date (text) - supports multiple formats
   - Description (text)
   - Amount (real/float)
   - Entity ID (varchar, foreign key, optional)
   - Original Description (text)
   - Category ID (varchar, foreign key to categories, optional)
   - Account ID (varchar, foreign key to accounts, optional)
   - Currency (text, default: "AOA")

5. **Budgets Table**: Monthly spending limits
   - ID (varchar, primary key)
   - Category ID (varchar, foreign key)
   - Year (integer)
   - Month (integer, 1-12)
   - Amount (real/float)

**Migration Strategy**: Drizzle Kit push for schema changes (`npm run db:push`)

**Key Design Decisions**:
- Text-based date storage with multi-format parsing for flexibility
- Pattern matching array for flexible entity recognition
- Optional entity/category associations (nullable foreign keys)
- Budget spending calculated dynamically from transactions

### Build System

**Development**:
- Vite dev server with HMR
- TSX for TypeScript execution
- Replit-specific plugins (cartographer, dev banner, runtime error overlay)

**Production**:
- Custom build script (script/build.ts)
- esbuild for server bundling with selective dependency bundling
- Vite for client bundling
- Output: dist/public (client), dist/index.cjs (server)

**Path Aliases**:
- `@/*` → client/src/*
- `@shared/*` → shared/*
- `@assets/*` → attached_assets/*

### Authentication & Session Management

**Authentication Provider**: Replit Auth (OpenID Connect)
- Uses openid-client library for OIDC implementation
- Session storage via PostgreSQL (connect-pg-simple)
- Session secret stored as environment variable (SESSION_SECRET)

**Auth Flow**:
1. Unauthenticated users see Landing page with login CTA
2. `/api/login` initiates OIDC flow with Replit
3. `/api/callback` handles OIDC callback and creates session
4. `/api/logout` destroys session and redirects to home
5. `/api/auth/user` returns current authenticated user info

**Protected Routes**:
- All `/api/*` endpoints (except auth endpoints) require authentication
- Frontend uses `useAuth` hook to check authentication state
- Unauthenticated API requests return 401 status

**Session Configuration**:
- PostgreSQL session store with automatic table creation
- 7-day session TTL
- Secure cookies in production, HTTP-only in development

**Database Tables**:
- `users` - Stores user profile info (id, email, firstName, lastName, profileImageUrl)
- `sessions` - Managed by connect-pg-simple for session storage

## External Dependencies

### Core Framework Dependencies
- **React Ecosystem**: react, react-dom, @tanstack/react-query
- **Routing**: wouter
- **HTTP Server**: express with CORS support
- **Database**: @neondatabase/serverless (Neon PostgreSQL), drizzle-orm, drizzle-kit

### UI Component Libraries
- **Radix UI**: 20+ primitive components (@radix-ui/react-*)
- **Shadcn UI**: Pre-configured component system
- **Styling**: tailwindcss, tailwind-merge, clsx, class-variance-authority
- **Charts**: recharts for dashboard visualizations
- **Icons**: lucide-react

### Export Libraries
- **jsPDF**: PDF generation
- **jspdf-autotable**: Table formatting in PDFs
- **xlsx**: Excel file generation

### Validation & Type Safety
- **Zod**: Schema validation
- **drizzle-zod**: ORM-schema integration
- **TypeScript**: Full type safety across stack

### Date & Formatting
- **date-fns**: Date manipulation and formatting
- **Intl API**: Native browser APIs for Portuguese locale formatting (currency, dates)

### Development Tools
- **Vite**: Build tool and dev server
- **esbuild**: Production bundling
- **tsx**: TypeScript execution
- **Replit Plugins**: Development experience enhancements

### Notable Utilities
- **nanoid**: ID generation
- **embla-carousel-react**: Carousel component
- **cmdk**: Command palette component
- **react-hook-form + @hookform/resolvers**: Form management

### Design System Configuration
- **Google Fonts**: Inter (primary), DM Sans, Fira Code, Geist Mono, Architects Daughter
- **Custom CSS Variables**: Comprehensive theme system in index.css
- **Tailwind Config**: Custom border radius, color system with HSL values

## Default Categories (Portuguese)

The application initializes with these default expense categories:
| Name | Icon | Color |
|------|------|-------|
| Casa | home | #6366f1 (Indigo) |
| Alimentação | utensils | #10b981 (Emerald) |
| Transportes | car | #f59e0b (Amber) |
| Saúde | heart-pulse | #ef4444 (Red) |
| Lazer | gamepad-2 | #8b5cf6 (Violet) |
| Educação | graduation-cap | #3b82f6 (Blue) |
| Serviços | wrench | #64748b (Slate) |
| Compras | shopping-bag | #ec4899 (Pink) |
| Outros | folder | #71717a (Zinc) |
