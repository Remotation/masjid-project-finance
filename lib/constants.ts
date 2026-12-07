import { CRORE_RUPEES } from "@/lib/money";

/**
 * Opening budget heads for the Qutbi Masjid renovation.
 * Masjid (Rs 2 crore) and Jamaat Khana (Rs 3 crore) are editable placeholders.
 * The other heads start at zero until the committee sets a budget.
 */
export const SEEDED_HEADS: { name: string; budgetRupees: number; sortOrder: number }[] = [
  { name: "Masjid", budgetRupees: 2 * CRORE_RUPEES, sortOrder: 1 },
  { name: "Masjid Extension", budgetRupees: 0, sortOrder: 2 },
  { name: "Jamaat Khana", budgetRupees: 3 * CRORE_RUPEES, sortOrder: 3 },
  { name: "Complex", budgetRupees: 0, sortOrder: 4 },
  { name: "Smart Kitchen", budgetRupees: 0, sortOrder: 5 },
  { name: "Offices", budgetRupees: 0, sortOrder: 6 },
];

export const APP_NAME = "Masjid Project Finance";
export const ORG_NAME = "Qutbi Masjid";
