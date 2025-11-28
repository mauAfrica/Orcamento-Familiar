# Family Budget Management Application

## Overview

This is a family budget management application designed to help users track their finances by uploading bank statement CSV files, categorizing transactions, and associating them with creditors and debtors (entities). The application provides a dashboard with financial insights, transaction management, and entity management capabilities.

**Primary Language**: Portuguese (Portugal)

**Core Purpose**: Enable families to manage their budget by importing bank transactions, automatically recognizing entities through pattern matching, and visualizing financial data through an intuitive dashboard.

## User Preferences

Preferred communication style: Simple, everyday language.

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

**Key Design Decisions**:
- Typography: Inter font family via Google Fonts CDN for clarity
- Spacing system: Tailwind units (2, 4, 6, 8, 12, 16) for consistency
- Monospaced numbers (tabular-nums) for financial amounts
- Portuguese locale for currency (EUR) and date formatting
- Progressive disclosure pattern for complex features

### Backend Architecture

**Runtime**: Node.js with TypeScript (ES Modules)

**Framework**: Express.js for HTTP server

**API Design**: RESTful JSON API with the following endpoints:
- `/api/entities` - CRUD operations for creditors/debtors
- `/api/transactions` - Transaction management and bulk CSV uploads
- `/api/stats/*` - Dashboard statistics and summaries

**Data Validation**: Zod schemas with drizzle-zod integration for type-safe validation

**Key Design Decisions**:
- In-memory storage implementation (MemStorage class) for development
- Pattern-based entity recognition for automatic transaction categorization
- Bulk transaction creation support for CSV imports
- Request logging middleware for debugging
- Static file serving for production builds

### Data Storage

**Database**: PostgreSQL via Neon serverless driver (@neondatabase/serverless)

**ORM**: Drizzle ORM with TypeScript schema definitions

**Schema Structure**:
1. **Entities Table**: Stores creditors and debtors
   - ID (varchar, primary key)
   - Name (text)
   - Type (text enum: "credor" or "devedor")
   - Patterns (text array) - for automatic transaction matching

2. **Transactions Table**: Bank movements
   - ID (varchar, primary key)
   - Date (text)
   - Description (text)
   - Amount (real/float)
   - Entity ID (varchar, foreign key)
   - Original Description (text)

**Migration Strategy**: Drizzle Kit for schema migrations to migrations/ directory

**Key Design Decisions**:
- Text-based date storage for simplicity
- Pattern matching array for flexible entity recognition
- Optional entity association (nullable foreign key)
- Separate storage of original vs. cleaned descriptions

### Build System

**Development**:
- Vite dev server with HMR
- TSX for TypeScript execution
- Replit-specific plugins (cartographer, dev banner, runtime error overlay)

**Production**:
- Custom build script (script/build.ts)
- esbuild for server bundling with selective dependency bundling (allowlist approach)
- Vite for client bundling
- Output: dist/public (client), dist/index.cjs (server)

**Path Aliases**:
- `@/*` → client/src/*
- `@shared/*` → shared/*
- `@assets/*` → attached_assets/*

### Authentication & Session Management

**Current State**: No authentication implemented (connect-pg-simple, express-session, passport dependencies present but unused)

**Future Consideration**: Infrastructure exists for adding PostgreSQL-backed sessions and local auth strategy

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