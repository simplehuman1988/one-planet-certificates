"use client";

import React, { useState } from "react";
import { ECO_PRODUCTS } from "@/lib/certificate-client";

interface Props {
  open: boolean;
  onClose: () => void;
  initialAmount: number;
  selectedProducts: string[];
  onToggleProduct: (id: string) => void;
}

export default function GiftTokenModal({
  open,
  onClose,
  initialAmount,
  selectedProducts,
  onToggleProduct
}: Props) {
  const [note, setNote] = useState("");
  const [recorded, setRecorded] = useState(false);

  if (!open) return null;

  const productsTotal = ECO_PRODUCTS.filter((p) => selectedProducts.includes(p.id)).reduce(
    (s, p) => s + p.price,
    0
  );
  const total = initialAmount + productsTotal;

  return (
    <div className="one-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="gift-modal-title">
      <div className="one-modal-card" style={{ maxWidth: 520 }}>
        <button type="button" className="one-modal-close" onClick={onClose} aria-label="Close Token of Gift">
          ×
        </button>

        {!recorded ? (
          <div>
            <h2 id="gift-modal-title" style={{ margin: "0 0 6px" }}>
              Optional $1 Token of Gratitude
            </h2>
            <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--slate)" }}>
              We never ask anything from you — free eco-action certificates stay 100% free forever.
            </p>

            <div style={{ display: "grid", gap: 8, margin: "14px 0" }}>
              {ECO_PRODUCTS.map((p) => {
                const picked = selectedProducts.includes(p.id);
                return (
                  <label
                    key={p.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: picked ? "1.5px solid #090b0c" : "1px solid #e5e8ec",
                      cursor: "pointer"
                    }}
                  >
                    <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}>
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={() => onToggleProduct(p.id)}
                      />
                      <span>{p.name}</span>
                    </span>
                    <strong className="tnum">${p.price}</strong>
                  </label>
                );
              })}
            </div>

            <div className="gift-total-row">
              <span>Optional total</span>
              <span className="tnum">${total}</span>
            </div>

            <div className="field">
              <label htmlFor="gift-note-input">Leave a note for the ONE team (optional)</label>
              <input
                id="gift-note-input"
                className="input"
                type="text"
                maxLength={140}
                placeholder="Keep going — ONE Planet, ONE Achievement!"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => setRecorded(true)}
            >
              Record my ${total} Token of Gratitude
            </button>
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "12px 0" }}>
            <div className="thankyou-circle" style={{ margin: "0 auto 14px" }}>
              ✓
            </div>
            <h2>Thank you — you are ONE of us!</h2>
            <p style={{ color: "var(--slate)", fontSize: 14.5 }}>
              Your optional ${total} token of appreciation has been recorded. ONE Planet, ONE Achievement.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => {
                setRecorded(false);
                onClose();
              }}
            >
              Back to ONE
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
