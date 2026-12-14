export type Currency = "GTQ" | "USD";

export type Client = {
  id: string;
  name: string;
  legal_name: string | null;
  tax_id: string | null;
  contact_email: string | null;
  currency: Currency;
  default_rate: number;
  include_tax: boolean;
  requires_proforma: boolean;
  notes: string | null;
  active: boolean;
};

export type ClientBag = {
  id: string;
  client_id: string;
  name: string;
  monthly_hours: number;
  monthly_fee: number;
  overage_rate: number;
  active: boolean;
};

export type Case = {
  id: string;
  source_client: string;
  source_case: string;
  client_id: string | null;
  display_name: string | null;
  billing_mode: "hora" | "bolsa_mensual" | "bolsa_compartida" | null;
  rate: number | null;
  monthly_fee: number | null;
  bag_hours: number | null;
  bag_id: string | null;
  active: boolean;
};

export type TimeEntry = {
  id: string;
  case_id: string;
  staff: string;
  work_date: string;
  note: string;
  minutes: number;
  billable_minutes: number;
  adjust_reason: string | null;
  status: "pendiente" | "en_proforma" | "aprobado" | "facturado" | "no_cobrable";
  proforma_id: string | null;
};

export type ManualItem = {
  id: string;
  client_id: string;
  case_id: string | null;
  kind: "gasto" | "cargo" | "servicio";
  item_date: string;
  description: string;
  amount: number;
  status: "pendiente" | "en_proforma" | "aprobado" | "facturado";
  proforma_id: string | null;
};

export type Proforma = {
  id: string;
  number: string;
  client_id: string;
  period: string;
  currency: Currency;
  include_tax: boolean;
  status: "borrador" | "enviada" | "aprobada" | "facturada" | "anulada";
  po_number: string | null;
  invoice_number: string | null;
  subtotal: number;
  tax: number;
  total: number;
  notes: string | null;
  created_at: string;
  sent_at: string | null;
  approved_at: string | null;
  invoiced_at: string | null;
};

export const caseName = (c: Pick<Case, "display_name" | "source_case">) => c.display_name || c.source_case;

export const MODE_LABEL: Record<NonNullable<Case["billing_mode"]>, string> = {
  hora: "Por hora",
  bolsa_mensual: "Bolsa mensual",
  bolsa_compartida: "Bolsa compartida",
};

export const STATUS_LABEL: Record<string, string> = {
  pendiente: "Pendiente",
  en_proforma: "En proforma",
  aprobado: "Aprobado con OC",
  facturado: "Facturado",
  no_cobrable: "No cobrable",
  borrador: "Borrador",
  enviada: "Enviada",
  aprobada: "Aprobada con OC",
  facturada: "Facturada",
  anulada: "Anulada",
};
