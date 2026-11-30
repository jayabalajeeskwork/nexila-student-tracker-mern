
import { useEffect, useMemo, useState } from "react";
import api from "../../api/http";
import { useAuth } from "../../context/AuthContext";
import { money } from "../../utils/helpers";
import "./StudentFees.css";
import { downloadFeeReceipt } from "../../utils/feeReceipt";

function formatDate(value) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function StudentFees() {
  const { user } = useAuth();

  const [student, setStudent] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadFees() {
    try {
      setLoading(true);
      setError("");

      // Backend automatically filters payments using req.user.refId.
      const [studentRes, paymentRes] = await Promise.all([
        api.get("/students"),
        api.get("/payments"),
      ]);

      const students = studentRes.data || [];

      const myStudent = students.find(
        (item) => String(item._id) === String(user?.refId)
      );

      setStudent(myStudent || null);
      setPayments(paymentRes.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load your fee details"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFees();
  }, [user?.refId]);

  const totalPaid = useMemo(
    () =>
      payments.reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      ),
    [payments]
  );

  const totalFee = Number(student?.totalFee || 0);
  const balance = Math.max(0, totalFee - totalPaid);
  const isCleared = balance <= 0;

  if (loading) {
    return (
      <section className="student-fees-page">
        <p>Loading your fee details...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="student-fees-page">
        <p className="student-fees-error">{error}</p>
      </section>
    );
  }

  if (!student) {
    return (
      <section className="student-fees-page">
        <div className="student-fees-empty">
          Student profile not found.
        </div>
      </section>
    );
  }

  return (
    <section className="student-fees-page">
      <div className="student-fees-heading">
        <div>
          <h2>My Fees</h2>
          <p>View your course fee and payment history</p>
        </div>
      </div>

      {/* Course fee summary */}
      <div className="student-fee-card">
        <div className="student-fee-top">
          <div>
            <h3>{student.batch?.name || "My Course"}</h3>
            <span className="student-fee-subtitle">
              {isCleared ? "Cleared" : "Pending"}
            </span>
          </div>

          <span
            className={`student-fee-status ${
              isCleared ? "cleared" : "pending"
            }`}
          >
            {isCleared ? "Fully Paid" : "Fee Pending"}
          </span>
        </div>

        <div className="student-fee-summary">
          <div>
            <span>Course fee</span>
            <strong>{money(totalFee)}</strong>
          </div>

          <div>
            <span>Paid</span>
            <strong className="paid">{money(totalPaid)}</strong>
          </div>

          <div>
            <span>Balance</span>
            <strong className={balance > 0 ? "due" : "paid"}>
              {money(balance)}
            </strong>
          </div>
        </div>

        <div className="student-fee-progress">
          <div
            style={{
              width: `${
                totalFee > 0
                  ? Math.min(100, (totalPaid / totalFee) * 100)
                  : 0
              }%`,
            }}
          />
        </div>

        <p className="student-fee-progress-text">
          {totalFee > 0
            ? `${Math.min(
                100,
                Math.round((totalPaid / totalFee) * 100)
              )}% paid`
            : "Course fee not set"}
        </p>
      </div>

      {/* Payment history */}
      <div className="student-payment-heading">
        <div>
          <h3>Payments</h3>
          <p>{payments.length} payment records</p>
        </div>

        <strong>{money(totalPaid)} paid</strong>
      </div>

     
{payments.length > 0 ? (
  <div className="student-payment-list">
    {payments.map((payment) => (
      <article
        className="student-payment-item"
        key={payment._id}
      >
        <div className="student-payment-icon">₹</div>

        <div className="student-payment-info">
          <strong>{money(payment.amount)}</strong>

          <span>{formatDate(payment.date)}</span>

          {payment.mode && (
            <small>{payment.mode}</small>
          )}

          <small>
            Receipt: {payment.receiptNumber ||
              `NXL-${String(payment.date || "").replace(/-/g, "").slice(2)}-${String(payment._id).slice(0, 4).toUpperCase()}`}
          </small>

          <button
            type="button"
            className="student-fee-download-btn"
            onClick={() =>
              downloadFeeReceipt(student, payment, payments)
            }
          >
            <span>↓</span> Download Receipt
          </button>
        </div>
      </article>
    ))}
  </div>
) : (
  <div className="student-fees-empty">
    No payments recorded yet.
  </div>
)}

    </section>
  );
}
