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
  const date = new Date(dateString);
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

// Parse date from various CSV formats
export function parseDate(value: string): string {
  // Try DD/MM/YYYY format
  const ddmmyyyy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
  const match = value.match(ddmmyyyy);
  if (match) {
    const [, day, month, year] = match;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  // Try YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  
  // Try DD-MM-YYYY format
  const ddmmyyyyDash = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;
  const matchDash = value.match(ddmmyyyyDash);
  if (matchDash) {
    const [, day, month, year] = matchDash;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  return value;
}
