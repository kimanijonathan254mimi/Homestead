import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut 
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request full spreadsheets access scope
provider.addScope('https://www.googleapis.com/auth/spreadsheets');

let cachedAccessToken: string | null = null;
let isSigningIn = false;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Initiate Google Sign-In with popup
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Sheets access token from authentication.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Google Sheets Sign-In action failed:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

// Interface for export parameters
export interface ExportParams {
  selectedMonth: string;
  selectedPropertyLabel: string;
  includeIncome: boolean;
  includeUnpaid: boolean;
  includeExpenses: boolean;
  incomeRecords: any[];
  unpaidRecords: any[];
  expenseRecords: any[];
  properties: any[];
  accessToken: string;
}

/**
 * Creates a brand new Google Spreadsheet with active sheets/worksheets and batch updates values
 */
export const exportToGoogleSheets = async (params: ExportParams): Promise<string> => {
  const {
    selectedMonth,
    selectedPropertyLabel,
    includeIncome,
    includeUnpaid,
    includeExpenses,
    incomeRecords,
    unpaidRecords,
    expenseRecords,
    properties,
    accessToken,
  } = params;

  // 1. Plan sheets dynamically based on active selection checks
  const sheets: any[] = [];
  
  // Sheet 1 is always the Summary tab
  sheets.push({
    properties: {
      title: "Overview Summary",
      gridProperties: {
        columnCount: 10,
        rowCount: 50
      }
    }
  });

  if (includeUnpaid) {
    sheets.push({
      properties: {
        title: "Outstanding Late Rents",
        gridProperties: {
          columnCount: 8,
          rowCount: unpaidRecords.length > 0 ? unpaidRecords.length + 10 : 30
        }
      }
    });
  }

  if (includeIncome) {
    sheets.push({
      properties: {
        title: "Secured Revenues",
        gridProperties: {
          columnCount: 8,
          rowCount: incomeRecords.length > 0 ? incomeRecords.length + 10 : 30
        }
      }
    });
  }

  if (includeExpenses) {
    sheets.push({
      properties: {
        title: "Operational Expenses",
        gridProperties: {
          columnCount: 10,
          rowCount: expenseRecords.length > 0 ? expenseRecords.length + 10 : 30
        }
      }
    });
  }

  // 2. HTTP Call to Create the Spreadsheet
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: `Homestead Pro Financial Ledger - ${selectedMonth}`
      },
      sheets
    })
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const spreadsheet = await createResponse.json();
  const spreadsheetId = spreadsheet.spreadsheetId;
  const spreadsheetUrl = spreadsheet.spreadsheetUrl;

  // 3. Construct cellular rows for each tab
  const dataPayload: any[] = [];

  // Content A: Overview Summary sheet
  const summaryValues: any[][] = [
    ["HOMESTEAD PRO LANDLORD SUITE", "", "", ""],
    ["FINANCIAL AUDIT SUMMARY LEDGER", "", "", ""],
    ["", "", "", ""],
    ["Billing Cycle:", selectedMonth, "", ""],
    ["Property Scope:", selectedPropertyLabel, "", ""],
    ["Export Date (UTC):", new Date().toISOString(), "", ""],
    ["", "", "", ""],
    ["NET OPERATING BALANCE ANALYSIS", "", "", ""],
    ["Metric", "Value", "", ""],
  ];

  const totalCollected = incomeRecords.reduce((sum, r) => {
    const inv = r.invoice;
    const lease = r.lease;
    const prop = r.property;
    return sum + (inv?.paidAmount || inv?.amount || lease?.rentAmount || prop?.rentAmount || 0);
  }, 0);

  const totalExpenses = expenseRecords.reduce((sum, r) => sum + r.amount, 0);
  const netSurplus = totalCollected - totalExpenses;

  summaryValues.push(["Total Rent Inflow Collected", `Ksh ${totalCollected.toLocaleString()}`]);
  summaryValues.push(["Total Operational Outflows", `Ksh ${totalExpenses.toLocaleString()}`]);
  summaryValues.push(["Operating Balance Surplus", `Ksh ${netSurplus.toLocaleString()}`]);
  summaryValues.push(["", ""]);
  
  summaryValues.push(["ACTIVE STATUS COVENANT INDICATOR", ""]);
  summaryValues.push(["Included Client Sectors:", ""]);
  summaryValues.push(["  - Paid Rent Income Tracker", includeIncome ? "ACTIVE" : "INACTIVE"]);
  summaryValues.push(["  - Late & Pending Rent Roster", includeUnpaid ? "ACTIVE" : "INACTIVE"]);
  summaryValues.push(["  - Operating Maintenance Expense Ledger", includeExpenses ? "ACTIVE" : "INACTIVE"]);

  dataPayload.push({
    range: "'Overview Summary'!A1",
    values: summaryValues
  });

  // Content B: Unpaid/Late Rents tab
  if (includeUnpaid) {
    const rows: any[][] = [
      ["Resident Name", "Unit / Property Address", "Compliance Status", "Rent Due Status", "Amount Due", "Deadline / Due Date", "Resident Phone", "Resident Email"]
    ];

    unpaidRecords.forEach(({ tenant, property, invoice, lease, rentPaidStatus }) => {
      const isOverdue = rentPaidStatus === 'overdue' || (invoice && invoice.status === 'overdue');
      const owedAmount = invoice?.amount || lease?.rentAmount || property?.rentAmount || 0;
      rows.push([
        tenant.name || "N/A",
        property?.name || "Unassigned",
        isOverdue ? "LATE / OVERDUE" : "PENDING DEPOSIT",
        invoice?.status ? invoice.status.toUpperCase() : "UNPAID",
        owedAmount,
        invoice?.dueDate || `Day ${tenant.rentDueDate}`,
        tenant.phone || "N/A",
        tenant.email || "N/A"
      ]);
    });

    if (unpaidRecords.length === 0) {
      rows.push(["✓ 100% tenant ledger clearance. No unpaid rentals pending."]);
    }

    dataPayload.push({
      range: "'Outstanding Late Rents'!A1",
      values: rows
    });
  }

  // Content C: Income tab
  if (includeIncome) {
    const rows: any[][] = [
      ["Resident Name", "Unit / Property Address", "Status", "Amount Deposited", "Payment Channel", "Payment Reference Code", "Logged At/By"]
    ];

    incomeRecords.forEach(({ tenant, property, invoice, lease }) => {
      const depositAmt = invoice?.paidAmount || invoice?.amount || lease?.rentAmount || property?.rentAmount || 0;
      rows.push([
        tenant.name || "N/A",
        property?.name || "Unassigned",
        "COMPLIANT / PAID",
        depositAmt,
        (invoice?.paymentMethod || "mpesa").toUpperCase(),
        invoice?.paymentReference || "VERIFIED SYSTEM REF",
        invoice?.paidAt || "System Reconciliation"
      ]);
    });

    if (incomeRecords.length === 0) {
      rows.push(["No compliant rent deposits recorded for parameter."]);
    }

    dataPayload.push({
      range: "'Secured Revenues'!A1",
      values: rows
    });
  }

  // Content D: Expenses sheet
  if (includeExpenses) {
    const rows: any[][] = [
      ["Expense ID", "Category", "Target Unit", "Date Disbursed", "Amount", "Purpose/Description"]
    ];

    expenseRecords.forEach((exp) => {
      const prop = properties.find(p => p.id === exp.propertyId);
      rows.push([
        `EXP-${exp.id.toUpperCase()}`,
        exp.category.toUpperCase(),
        prop?.name || "All Estates",
        exp.date,
        exp.amount,
        exp.description
      ]);
    });

    if (expenseRecords.length === 0) {
      rows.push(["No operating expenses logged details."]);
    }

    dataPayload.push({
      range: "'Operational Expenses'!A1",
      values: rows
    });
  }

  // 4. Batch update spreadsheet values in one fetch call
  const updateResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      valueInputOption: "USER_ENTERED",
      data: dataPayload
    })
  });

  if (!updateResponse.ok) {
    const errText = await updateResponse.text();
    throw new Error(`Failed to write rows content to the Sheets spreadsheet: ${errText}`);
  }

  return spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
};

export interface ResidentExportParams {
  tenant: any;
  property: any;
  payments: any[];
  repairs: any[];
  accessToken: string;
}

/**
 * Creates a brand new Google Spreadsheet for a single resident statement
 */
export const exportResidentStatementToGoogleSheets = async (params: ResidentExportParams): Promise<string> => {
  const { tenant, property, payments, repairs, accessToken } = params;

  const sheets = [
    {
      properties: {
        title: "Resident Overview Summary",
        gridProperties: { columnCount: 8, rowCount: 40 }
      }
    },
    {
      properties: {
        title: "Rent Payments Ledger",
        gridProperties: { columnCount: 10, rowCount: payments.length > 0 ? payments.length + 10 : 30 }
      }
    },
    {
      properties: {
        title: "Maintenance & Unit Repairs",
        gridProperties: { columnCount: 8, rowCount: repairs.length > 0 ? repairs.length + 10 : 30 }
      }
    }
  ];

  // 1. HTTP Call to Create the Spreadsheet
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: `Homestead Pro Resident Account Statement - ${tenant.name}`
      },
      sheets
    })
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const spreadsheet = await createResponse.json();
  const spreadsheetId = spreadsheet.spreadsheetId;
  const spreadsheetUrl = spreadsheet.spreadsheetUrl;

  // 2. Build rows for each sheet
  const dataPayload: any[] = [];

  // Sheet 1: Resident Overview Summary
  const summaryValues: any[][] = [
    ["HOMESTEAD PRO LANDLORD SUITE", "", "", ""],
    ["OFFICIAL RESIDENT ACCOUNT STATEMENT & LEDGER", "", "", ""],
    ["", "", "", ""],
    ["Resident/Client Name:", tenant.name, "Lease Period Commenced:", tenant.leaseStart],
    ["Email/Contract Inbox:", tenant.email, "Lease Period Termination:", tenant.leaseEnd],
    ["Contact Phone No:", tenant.phone, "Monthly Rent Cycle Due Date:", `Day ${tenant.rentDueDate}`],
    ["", "", "", ""],
    ["ASSIGNED RESISTANCE UNIT DETAILS", "", "", ""],
    ["Allocated Estate Unit:", property ? property.name : "Unassigned Unit", "Location Address:", property ? property.address : "N/A"],
    ["Unit Asset Class Type:", property ? property.type.toUpperCase() : "N/A", "Configured Baseline Rent:", property ? `Ksh ${property.rentAmount.toLocaleString()}` : "N/A"],
    ["", "", "", ""],
    ["HISTORIC RECONCILIATION SUMMARY STATUS", "", "", ""],
    ["Metric Description", "Calculation Metric Total", "", ""],
  ];

  const totalPaidSum = payments.reduce((sum, pay) => sum + (pay.amount || pay.paidAmount || 0), 0);
  summaryValues.push(["Total Validated Rent Receipts Paid", `Ksh ${totalPaidSum.toLocaleString()}`]);
  summaryValues.push(["Total Work Order Repairs Completed", `${repairs.length} issues registered`]);
  summaryValues.push(["Current Resident Financial Status", tenant.rentStatus.toUpperCase()]);
  summaryValues.push(["Statement Export Timestamp", new Date().toUTCString()]);

  dataPayload.push({
    range: "'Resident Overview Summary'!A1",
    values: summaryValues
  });

  // Sheet 2: Rent Payments Ledger
  const paymentHeader = [
    "Log ID / Receipt Ref",
    "Billing Cycle Month",
    "Date Paid / Handed Over",
    "Amount Tendered (Ksh)",
    "Payment Mode Status",
    "Receipt Book No",
    "Receipt Page No",
    "Verification Notes / Reference Details"
  ];
  const paymentRows: any[][] = [paymentHeader];

  payments.forEach((pay) => {
    paymentRows.push([
      pay.id,
      pay.month || "Direct Receipt",
      pay.paidAt || pay.receivedDate || "N/A",
      pay.amount || pay.paidAmount || 0,
      (pay.paymentMethod || "mpesa").toUpperCase(),
      pay.receiptBookNumber || "--",
      pay.receiptPageNumber || "--",
      pay.comment || pay.paymentReference || "Verified Core Collection Balance"
    ]);
  });

  if (payments.length === 0) {
    paymentRows.push(["No validated payments have been recorded for this resident's ledger."]);
  }

  dataPayload.push({
    range: "'Rent Payments Ledger'!A1",
    values: paymentRows
  });

  // Sheet 3: Maintenance & Unit Repairs
  const repairsHeader = [
    "Work Order ID",
    "Task Title / Short Term",
    "Detailed Technical Description",
    "Prioritized Risk Status",
    "Request Logs Timestamp",
    "Operational Status Value",
    "Assigned Field Technician / Contractor"
  ];
  const repairsRows: any[][] = [repairsHeader];

  repairs.forEach((rep) => {
    repairsRows.push([
      rep.id,
      rep.title,
      rep.description,
      rep.priority.toUpperCase(),
      rep.createdAt,
      rep.status.toUpperCase(),
      rep.assignedTo || "Triage Pending / Staff Assigned"
    ]);
  });

  if (repairs.length === 0) {
    repairsRows.push(["No maintenance orders or unit repairs requested by this resident's address."]);
  }

  dataPayload.push({
    range: "'Maintenance & Unit Repairs'!A1",
    values: repairsRows
  });

  // 3. Batch post updates
  const updateResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      valueInputOption: "USER_ENTERED",
      data: dataPayload
    })
  });

  if (!updateResponse.ok) {
    const errText = await updateResponse.text();
    throw new Error(`Failed to write statements rows content to the Sheets spreadsheet: ${errText}`);
  }

  return spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
};

export interface ManualReceiptExportParams {
  receipts: any[];
  tenants: any[];
  properties: any[];
  accessToken: string;
}

/**
 * Creates a brand new Google Spreadsheet for manual rent receipts log list
 */
export const exportManualReceiptsToGoogleSheets = async (params: ManualReceiptExportParams): Promise<string> => {
  const { receipts, tenants, properties, accessToken } = params;

  const sheets = [
    {
      properties: {
        title: "Manual Receipts Ledger",
        gridProperties: { columnCount: 10, rowCount: receipts.length > 0 ? receipts.length + 15 : 40 }
      }
    }
  ];

  // 1. HTTP Call to Create the Spreadsheet
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: {
        title: `Homestead Pro Manual Rent Receipts Log List`
      },
      sheets
    })
  });

  if (!createResponse.ok) {
    const errText = await createResponse.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const spreadsheet = await createResponse.json();
  const spreadsheetId = spreadsheet.spreadsheetId;
  const spreadsheetUrl = spreadsheet.spreadsheetUrl;

  // 2. Build rows for Sheet
  const headerRow = [
    "Receipt ID",
    "Created Date",
    "Resident Name",
    "Unit / Property",
    "Amount (Ksh)",
    "Date Received",
    "Payment Mode",
    "Receipt Book",
    "Receipt Page",
    "Internal Comments / Reference"
  ];

  const rows: any[][] = [
    ["HOMESTEAD PRO LANDLORD SUITE", "", "", "", "", "", "", "", "", ""],
    ["MANUAL RENT RECEIPTS LOG LIST - GLOBAL LEDGER", "", "", "", "", "", "", "", "", ""],
    ["Export Date (UTC):", new Date().toUTCString(), "", "", "", "", "", "", "", ""],
    ["Total Records Exported:", receipts.length, "", "", "", "", "", "", "", ""],
    ["Total Collected Amount:", `Ksh ${receipts.reduce((sum, r) => sum + r.amount, 0).toLocaleString()}`, "", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    headerRow
  ];

  receipts.forEach((rcpt) => {
    const tenant = tenants.find(t => t.id === rcpt.tenantId);
    const prop = properties.find(p => p.id === rcpt.propertyId);
    rows.push([
      rcpt.id,
      rcpt.createdAt ? new Date(rcpt.createdAt).toLocaleDateString() : "--",
      tenant?.name || "N/A",
      prop?.name || "All Estates",
      rcpt.amount,
      rcpt.receivedDate,
      (rcpt.paymentMethod || "mpesa").toUpperCase(),
      rcpt.receiptBookNumber || "--",
      rcpt.receiptPageNumber || "--",
      rcpt.comment || "--"
    ]);
  });

  if (receipts.length === 0) {
    rows.push(["No manual receipts have been logged in this database yet."]);
  }

  const dataPayload = [
    {
      range: "'Manual Receipts Ledger'!A1",
      values: rows
    }
  ];

  const updateResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      valueInputOption: "USER_ENTERED",
      data: dataPayload
    })
  });

  if (!updateResponse.ok) {
    const errText = await updateResponse.text();
    throw new Error(`Failed to write receipts rows to the Sheets spreadsheet: ${errText}`);
  }

  return spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
};
