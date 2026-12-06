
import { jsPDF } from "jspdf";
import api from "../api/http";

const ORG = {
  name: "Nexila Technologies",
  address:
    "No: 47, First Floor, Kamaraj Street, West Tambaram, Chennai - 45",
  phone: "+91 980 306 1234",
  phone2: "+91 96 29 173 443",
  email: "info@nexilatechnologies.com",
};

// Logo inside public folder
const LOGO_PATH = "/NT-logo-2.png";

const money = (amount) =>
  "Rs. " + Number(amount || 0).toLocaleString("en-IN");

// Load logo and prepare faded watermark
const loadLogo = (opacity = 1) => {
  return new Promise((resolve) => {
    const image = new Image();

    image.src = LOGO_PATH;

    image.onload = () => {
      const canvas = document.createElement("canvas");

      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      const ctx = canvas.getContext("2d");

      ctx.globalAlpha = opacity;
      ctx.drawImage(image, 0, 0);

      resolve({
        data: canvas.toDataURL("image/png"),
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    };

    image.onerror = () => resolve(null);
  });
};

const receiptNumber = (payment) => {
  if (payment.receiptNumber) {
    return payment.receiptNumber;
  }

  const date = String(payment.date || "").replace(/-/g, "").slice(2);
  const id = String(payment._id || "").slice(0, 4).toUpperCase();

  return `NXL-${date}-${id}`;
};

const numberToWords = (number) => {
  number = Math.floor(Number(number) || 0);

  if (!number) return "Zero";

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const convert = (n) => {
    if (n < 20) return ones[n];

    return (
      tens[Math.floor(n / 10)] +
      (n % 10 ? " " + ones[n % 10] : "")
    );
  };

  const hundred = (n) => {
    return (
      (n > 99
        ? ones[Math.floor(n / 100)] +
          " Hundred" +
          (n % 100 ? " " : "")
        : "") + (n % 100 ? convert(n % 100) : "")
    );
  };

  let result = "";

  [
    [10000000, "Crore"],
    [100000, "Lakh"],
    [1000, "Thousand"],
  ].forEach(([value, label]) => {
    if (number >= value) {
      result += hundred(Math.floor(number / value)) + " " + label + " ";
      number %= value;
    }
  });

  return (result + (number ? hundred(number) : "")).trim();
};

// Fetch full program name directly from database
async function getProgramName(student) {
  const programCode =
    typeof student.program === "object"
      ? student.program?.code
      : student.program;

  if (!programCode) return "-";

  try {
    const response = await api.get("/programs");

    const programList = Array.isArray(response.data)
      ? response.data
      : response.data.programs || [];

    const matchedProgram = programList.find(
      (item) =>
        String(item.code || "").trim().toUpperCase() ===
        String(programCode).trim().toUpperCase()
    );

    return matchedProgram?.name || programCode;
  } catch (error) {
    console.error("Unable to fetch program name:", error);
    return programCode;
  }
}

export async function downloadFeeReceipt(
  student,
  payment,
  payments = []
) {
  const doc = new jsPDF({
    unit: "mm",
    format: "a4",
  });

  // Load watermark
  const watermark = await loadLogo(0.08);

  // Fetch program name
  const program = await getProgramName(student);

  // Sort payments from oldest to newest
  const sortedPayments = [...payments].sort((a, b) => {
    const dateCompare = String(a.date || "").localeCompare(
      String(b.date || "")
    );

    if (dateCompare !== 0) return dateCompare;

    return String(a.createdAt || "").localeCompare(
      String(b.createdAt || "")
    );
  });

  // Calculate paid amount up to this receipt
  const paymentIndex = sortedPayments.findIndex(
    (item) => String(item._id) === String(payment._id)
  );

  const paymentsTillReceipt =
    paymentIndex >= 0
      ? sortedPayments.slice(0, paymentIndex + 1)
      : [payment];

  const paidTillReceipt = paymentsTillReceipt.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  );

  const courseFee = Number(student.totalFee || 0);

  const balance = Math.max(0, courseFee - paidTillReceipt);

  const batchName = student.batch?.name || "-";

  const domain = student.batch?.domain?.name || "-";

  const nextPayment =
    balance > 0
      ? student.nextDueDate || "Not set"
      : "-";

  const receiptNo = receiptNumber(payment);

  // Top design
  doc.setFillColor(60, 108, 222);
  doc.rect(0, 0, 210, 7, "F");

  doc.setFillColor(252, 90, 0);
  doc.rect(0, 0, 42, 7, "F");

  // Centre watermark behind receipt content
  if (watermark) {
    const watermarkWidth = 100;

    const watermarkHeight =
      (watermark.height / watermark.width) * watermarkWidth;

    doc.addImage(
      watermark.data,
      "PNG",
      (210 - watermarkWidth) / 2,
      95,
      watermarkWidth,
      watermarkHeight
    );
  }

  // Organization heading without logo
  doc.setTextColor(54, 84, 144);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);

  doc.text(ORG.name, 14, 23);

  // Receipt heading
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(54, 84, 144);

  doc.text("PAYMENT RECEIPT", 196, 20, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90, 102, 133);

  doc.text("Receipt no: " + receiptNo, 196, 29, {
    align: "right",
  });

  doc.text("Date: " + payment.date, 196, 35, {
    align: "right",
  });

  // Address and contact
  doc.text(ORG.address, 14, 39);

  doc.text(
    ORG.phone + " | " + ORG.phone2 + " | " + ORG.email,
    14,
    44
  );

  doc.setDrawColor(60, 108, 222);
  doc.setLineWidth(0.6);

  doc.line(14, 50, 196, 50);

  // Receipt details
  const rows = [
    ["Student name", student.name],
    ["Student phone", student.phone],
    ["Program type", program],
    ["Domain / course", domain],
    ["Batch", batchName],
    ["Payment mode", payment.mode || "-"],
    ["Fee", money(courseFee)],
    ["Paid till this receipt", money(paidTillReceipt)],
    ["Balance due", money(balance)],
    ["Next payment date", nextPayment],
  ];

  let y = 61;

  rows.forEach(([label, value]) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(90, 102, 133);

    doc.text(label, 14, y);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 33, 61);

    const lines = doc.splitTextToSize(
      String(value || "-"),
      110
    );

    doc.text(lines, 80, y);

    y += Math.max(9, lines.length * 5);
  });

  // Amount received section
  doc.setFillColor(232, 239, 252);

  doc.roundedRect(
    14,
    y + 2,
    182,
    24,
    2,
    2,
    "F"
  );

  doc.setTextColor(54, 84, 144);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");

  doc.text("Amount received", 20, y + 11);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);

  doc.text(money(payment.amount), 190, y + 12, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 102, 133);

  doc.text(
    "Rupees " + numberToWords(payment.amount) + " only",
    20,
    y + 20
  );

  y += 40;

  doc.setFontSize(9);

  doc.text(
    "This is a computer-generated receipt and does not need a signature.",
    14,
    y
  );

  doc.text(
    "Thank you for choosing " + ORG.name + ".",
    14,
    y + 6
  );

  // Download PDF
  doc.save("Receipt-" + receiptNo + ".pdf");
}
