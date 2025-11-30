// Format currency in Portuguese format (Angola locale)
export function formatCurrency(value: number, currency: string = "AOA"): string {
  return new Intl.NumberFormat("pt-AO", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// Format date in Portuguese format (DD/MM/YYYY)
export function formatDate(dateString: string): string {
  if (!dateString) return "";
  
  let date: Date | null = null;
  
  // Try DD/MM/YYYY format first (European/Portuguese)
  const ddmmyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  }
  
  // Try YYYY-MM-DD format (ISO)
  if (!date) {
    const isoMatch = dateString.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      const [, year, month, day] = isoMatch;
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    }
  }
  
  // Fallback to standard parsing
  if (!date) {
    date = new Date(dateString);
  }
  
  if (isNaN(date.getTime())) {
    return dateString;
  }
  
  return new Intl.DateTimeFormat("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

// Format month name in Portuguese
export function formatMonth(monthString: string): string {
  const [year, month] = monthString.split("-");
  const date = new Date(parseInt(year), parseInt(month) - 1);
  return new Intl.DateTimeFormat("pt-PT", {
    month: "long",
    year: "numeric",
  }).format(date);
}

// Parse amount from CSV string (handles Portuguese format with comma)
export function parseAmount(value: string): number {
  // Remove currency symbols and whitespace
  let cleaned = value.replace(/[€$£\s]/g, "").trim();
  
  // Handle Portuguese number format (1.234,56)
  if (cleaned.includes(",") && cleaned.includes(".")) {
    // Format: 1.234,56 -> 1234.56
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    // Format: 1234,56 -> 1234.56
    cleaned = cleaned.replace(",", ".");
  }
  
  return parseFloat(cleaned) || 0;
}

// Date format options for CSV import
export type DateFormatType = 
  | "DD/MM/YYYY"   // 31/12/2024 - European/Portuguese
  | "MM/DD/YYYY"   // 12/31/2024 - US
  | "YYYY-MM-DD"   // 2024-12-31 - ISO
  | "DD-MM-YYYY"   // 31-12-2024 - European with dash
  | "DD.MM.YYYY";  // 31.12.2024 - European with dot

export const DATE_FORMAT_OPTIONS: { value: DateFormatType; label: string; example: string }[] = [
  { value: "DD/MM/YYYY", label: "Dia/Mês/Ano", example: "31/12/2024" },
  { value: "MM/DD/YYYY", label: "Mês/Dia/Ano", example: "12/31/2024" },
  { value: "YYYY-MM-DD", label: "Ano-Mês-Dia (ISO)", example: "2024-12-31" },
  { value: "DD-MM-YYYY", label: "Dia-Mês-Ano", example: "31-12-2024" },
  { value: "DD.MM.YYYY", label: "Dia.Mês.Ano", example: "31.12.2024" },
];

// Parse date from CSV based on specified format, outputs DD/MM/YYYY for storage
export function parseDateWithFormat(value: string, sourceFormat: DateFormatType): string {
  const trimmed = value.trim();
  let day: string, month: string, year: string;

  switch (sourceFormat) {
    case "DD/MM/YYYY": {
      const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (match) {
        [, day, month, year] = match;
      } else return trimmed;
      break;
    }
    case "MM/DD/YYYY": {
      const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (match) {
        [, month, day, year] = match;
      } else return trimmed;
      break;
    }
    case "YYYY-MM-DD": {
      const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (match) {
        [, year, month, day] = match;
      } else return trimmed;
      break;
    }
    case "DD-MM-YYYY": {
      const match = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
      if (match) {
        [, day, month, year] = match;
      } else return trimmed;
      break;
    }
    case "DD.MM.YYYY": {
      const match = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (match) {
        [, day, month, year] = match;
      } else return trimmed;
      break;
    }
    default:
      return trimmed;
  }

  // Return in DD/MM/YYYY format for storage (standard Portuguese format)
  return `${day!.padStart(2, "0")}/${month!.padStart(2, "0")}/${year!}`;
}

// Parse date from various CSV formats (legacy - auto-detect)
export function parseDate(value: string): string {
  // Try DD/MM/YYYY format
  const ddmmyyyy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const match = value.match(ddmmyyyy);
  if (match) {
    const [, day, month, year] = match;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Try YYYY-MM-DD format
  const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Try DD-MM-YYYY format
  const ddmmyyyyDash = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
  const matchDash = value.match(ddmmyyyyDash);
  if (matchDash) {
    const [, day, month, year] = matchDash;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  return value;
}

// Convert DD/MM/YYYY to YYYY-MM-DD for HTML date input
export function toIsoDate(dateString: string): string {
  if (!dateString) return "";
  
  // Already ISO format
  const isoMatch = dateString.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  // DD/MM/YYYY format - convert to ISO
  const ddmmyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  return dateString;
}

// Convert YYYY-MM-DD to DD/MM/YYYY for storage
export function fromIsoDate(dateString: string): string {
  if (!dateString) return "";
  
  // ISO format - convert to DD/MM/YYYY
  const isoMatch = dateString.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  // Already DD/MM/YYYY format
  const ddmmyyyyMatch = dateString.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyyMatch) {
    const [, day, month, year] = ddmmyyyyMatch;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
  }
  
  return dateString;
}
