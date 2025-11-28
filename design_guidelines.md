# Design Guidelines: Aplicação de Gestão de Orçamento Familiar

## Design Approach

**Selected Approach**: Design System + Reference Hybrid
- **Primary System**: Material Design for data-heavy components and forms
- **Reference Inspiration**: Linear (for clean data tables), Stripe (for dashboard clarity), Notion (for intuitive categorization)
- **Rationale**: Financial management applications require clarity, efficiency, and trustworthy data presentation with minimal cognitive load

## Core Design Principles

1. **Data Clarity First**: Every financial number must be immediately scannable
2. **Progressive Disclosure**: Complex features revealed only when needed
3. **Spatial Consistency**: Predictable layouts reduce decision fatigue
4. **Hierarchical Typography**: Clear distinction between primary data and metadata

## Typography System

**Font Family**: Inter via Google Fonts (CDN)

**Hierarchy**:
- Page Titles: text-3xl font-semibold (Dashboard, Movimentos, Entidades)
- Section Headers: text-xl font-medium
- Card Titles: text-lg font-medium
- Body/Table Content: text-base font-normal
- Metadata/Labels: text-sm font-medium (uppercase tracking-wide for labels)
- Financial Amounts: text-lg font-semibold tabular-nums (monospaced numbers)
- Small Data: text-xs font-normal

## Layout System

**Spacing Primitives**: Use Tailwind units of 2, 4, 6, 8, 12, 16
- Micro spacing (icons, badges): p-2, gap-2
- Component internal: p-4, gap-4
- Card padding: p-6
- Section spacing: py-8, mb-8
- Page margins: p-8, max-w-7xl mx-auto

**Grid System**:
- Dashboard: 3-column grid (lg:grid-cols-3) for summary cards
- Transaction tables: Full-width with responsive columns
- Entity management: 2-column split (list + detail view)

## Component Library

### Navigation
- **Top Navigation Bar**: Fixed header with app logo, main navigation tabs (Dashboard, Movimentos, Entidades), user profile
- Height: h-16
- Shadow: subtle elevation
- Responsive: Hamburger menu on mobile

### Dashboard Components

**Summary Cards** (3-column grid):
- Total Receitas (Income)
- Total Despesas (Expenses)
- Saldo Atual (Current Balance)
- Each card: Rounded corners (rounded-lg), with large numeric display, small trend indicator, icon (Heroicons)

**Charts Section**:
- Monthly expense chart (bar/line chart using Chart.js)
- Expense breakdown by entity (pie/donut chart)
- Container: rounded-lg with p-6

### Data Tables

**Transaction Table**:
- Columns: Data, Descrição, Entidade, Valor, Ações
- Sticky header: Uppercase labels (text-xs font-medium uppercase tracking-wide)
- Row height: Comfortable spacing (py-4)
- Alternating row treatment for scannability
- Sortable columns with icon indicators
- Filters above table: Date range picker, amount range, entity filter
- Pagination at bottom

**Entity Table**:
- Columns: Nome, Tipo (Credor/Devedor), Padrões de Reconhecimento, Total Movimentos, Ações
- Similar styling to transaction table
- Quick actions: Edit, Delete, View transactions

### Forms

**CSV Upload**:
- Drag-and-drop zone: Large dashed border area (border-2 border-dashed), centered icon and text
- File input button as alternative
- Upload progress indicator
- CSV preview table after upload (first 10 rows)

**Entity Creation/Edit Form**:
- Vertical form layout with consistent spacing (space-y-6)
- Input fields: Full-width, consistent height (h-12), rounded-md
- Labels: Above inputs (text-sm font-medium mb-2)
- Multi-tag input for recognition patterns (pill-style tags with remove button)
- Radio buttons for Tipo (Credor/Devedor)

### Action Elements

**Buttons**:
- Primary: Larger size (px-6 py-3), rounded-lg
- Secondary: Same size, outlined variant
- Icon buttons: Square (h-10 w-10), centered icon
- Destructive: Use only for delete actions

**Badges/Tags**:
- Entity type indicators: Small rounded pills (px-3 py-1 text-xs rounded-full)
- Status indicators: Different visual treatments for recognized vs. unrecognized transactions

### Modals/Overlays

**Entity Assignment Modal**:
- Centered overlay with backdrop
- Max width: max-w-2xl
- Header: Transaction details
- Body: Entity selection list or create new entity form
- Footer: Cancel + Confirm buttons

**Confirmation Dialogs**:
- Small centered modal (max-w-md)
- Clear action description
- Two-button layout

## Specific Page Layouts

### Dashboard
- Full-width layout with max-w-7xl container
- Top: Summary cards (3-column grid, gap-6)
- Middle: Charts section (2-column grid on desktop, stack on mobile)
- Bottom: Recent transactions preview (table with "Ver todos" link)

### Movimentos (Transactions)
- Full-width table layout
- Top toolbar: CSV upload button, filters (date, amount, entity), search
- Main: Transaction table with pagination
- Right sidebar (optional): Quick entity assignment panel

### Entidades (Entities)
- Two-column layout (lg:grid-cols-3, col-span-1 for list, col-span-2 for detail)
- Left: Entity list with search and filter
- Right: Selected entity details with associated transactions, edit form

## Icons
- **Library**: Heroicons (CDN)
- **Usage**: 
  - Navigation: Home, List, Users
  - Actions: Upload, Edit, Trash, Check, X
  - Data: TrendingUp, TrendingDown, Calendar, CurrencyEuro
  - UI: ChevronDown, Search, Filter

## Accessibility
- All form inputs: Proper labels with for attributes
- Tables: Proper th/td structure with scope attributes
- Focus states: Visible keyboard navigation indicators
- ARIA labels for icon-only buttons
- Color-independent indicators (icons + text for positive/negative amounts)

## Responsive Behavior
- Desktop (lg): Multi-column layouts, side-by-side views
- Tablet (md): Reduced columns, maintain table structure
- Mobile (base): Single column, simplified tables (card-style rows), collapsed navigation

## Data Presentation Best Practices
- Currency: Always show € symbol, two decimal places, thousands separator
- Dates: Portuguese format (DD/MM/YYYY)
- Large numbers: Use spacing for readability (1 234,56 €)
- Negative amounts: Visual distinction (different treatment, not just minus sign)
- Empty states: Friendly messages with action prompts ("Ainda não há movimentos. Carregue o primeiro ficheiro CSV.")