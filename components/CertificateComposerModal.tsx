"use client";

import React, { useState } from "react";
import {
  buildActionHeadline,
  CERT_THEMES,
  DEDICATION_PRESETS,
  ECO_ACTIONS,
  RELATIONSHIPS,
  type CertPayload,
  type CertThemeId
} from "@/lib/certificate-client";

interface Props {
  open: boolean;
  onClose: () => void;
  cert: CertPayload;
  onSave: (updated: CertPayload) => void;
}

export default function CertificateComposerModal({ open, onClose, cert, onSave }: Props) {
  const [recipient, setRecipient] = useState(cert.recipient);
  const [relationship, setRelationship] = useState(cert.relationship || "Friend");
  const [action, setAction] = useState(cert.action || "cleaned_desk");
  const [place, setPlace] = useState(cert.place || "");
  const [theme, setTheme] = useState<CertThemeId>(cert.theme || "nordic");
  const initialPreset = DEDICATION_PRESETS.find((p) => p.message === cert.message)?.id || "custom";
  const [presetId, setPresetId] = useState<string>(initialPreset);
  const [message, setMessage] = useState(cert.message || "");

  if (!open) return null;

  const headline = buildActionHeadline(action, place || cert.city);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      ...cert,
      recipient: recipient.trim() || "Your Friend",
      relationship,
      action,
      place: place.trim() || cert.city,
      theme,
      message:
        message.trim() ||
        "I completed this eco-action for you as a small act of care — ONE Planet, ONE Action, ONE Achievement."
    });
    onClose();
  }

  return (
    <div className="one-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="comp-modal-title">
      <div className="one-modal-card is-wide">
        <button type="button" className="one-modal-close" onClick={onClose} aria-label="Close composer">
          ×
        </button>

        <div className="composer-grid">
          <form onSubmit={handleSave} className="composer-form-col">
            <h2 id="comp-modal-title" style={{ margin: "0 0 4px" }}>
              Personalize Free Certificate
            </h2>
            <p className="sub">Preview updates live. Export 1600×1120px zero-watermark PDF or PNG.</p>

            <div className="field">
              <label htmlFor="c-rec">Recipient&apos;s name</label>
              <input
                id="c-rec"
                className="input"
                type="text"
                maxLength={40}
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Eco-action</label>
              <div className="chip-scroll">
                {ECO_ACTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className="theme-chip"
                    aria-pressed={action === a.id}
                    onClick={() => setAction(a.id)}
                  >
                    {a.icon} {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="c-place">Place / City</label>
              <input
                id="c-place"
                className="input"
                type="text"
                maxLength={50}
                value={place}
                onChange={(e) => setPlace(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Relationship</label>
              <div className="chip-scroll">
                {RELATIONSHIPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="theme-chip"
                    aria-pressed={relationship === r}
                    onClick={() => setRelationship(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Certificate Style</label>
              <div className="theme-row" style={{ marginTop: 0 }}>
                {(Object.keys(CERT_THEMES) as CertThemeId[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="theme-chip"
                    aria-pressed={theme === t}
                    onClick={() => setTheme(t)}
                  >
                    {CERT_THEMES[t].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="c-msg-select">Why are you giving this certificate?</label>
              <select
                id="c-msg-select"
                className="input"
                value={presetId}
                onChange={(e) => {
                  const val = e.target.value;
                  setPresetId(val);
                  if (val === "custom") {
                    setMessage("");
                  } else {
                    const found = DEDICATION_PRESETS.find((p) => p.id === val);
                    if (found) setMessage(found.message);
                  }
                }}
              >
                {DEDICATION_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">✏️ Write my own custom message...</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="c-msg">
                {presetId === "custom" ? "Write your custom dedication note" : "Dedication note (editable)"}
              </label>
              <textarea
                id="c-msg"
                className="textarea"
                maxLength={320}
                placeholder="Write your own heartfelt note..."
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setPresetId("custom");
                }}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block">
              Save Certificate Slot →
            </button>
          </form>

          <div className="composer-preview-col">
            <div className="preview-caption">Live Recipient Preview</div>
            <div className="phone-frame">
              <div className="phone-notch" aria-hidden="true" />
              <div className="phone-screen" data-cert={theme}>
                <div className="phone-screen-top">
                  <span>ONE · Free Gift</span>
                  <span>{relationship}</span>
                </div>
                <div className="phone-tree-banner">
                  <div className="lead">{headline}</div>
                  <div className="pname">{recipient || "Your Friend"}</div>
                  <div className="pgiver">from {cert.giver || "you"}</div>
                </div>
                <div className="phone-quote-bubble">
                  “{message || "I completed this eco-action for you as a small act of care."}”
                </div>
                <div className="phone-motto">
                  ONE Planet · ONE Action · ONE Achievement
                  <br />
                  Because we all are ONE.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
