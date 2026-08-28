import { useEffect, useState } from "react";
import { listAdmins, addAdmin, removeAdmin } from "../lib/dataApi.js";

// Lets an admin view and manage the admin allowlist. The owner (set in
// firestore.rules) is always an admin and doesn't appear in this list.
export default function AdminsPanel() {
  const [admins, setAdmins] = useState([]);
  const [uid, setUid] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setError(null);
    try {
      setAdmins(await listAdmins());
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function add() {
    const id = uid.trim();
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      await addAdmin(id, label.trim() ? { label: label.trim() } : {});
      setUid("");
      setLabel("");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (!window.confirm(`Remove admin ${id}? They'll no longer be able to edit content.`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await removeAdmin(id);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="progress-row">
        <strong>Admins</strong>
      </div>
      <p className="small">
        Admins can create and edit content. To add someone, have them sign in,
        copy their admin UID from this page, and paste it below.
      </p>

      {admins.length === 0 && <p className="small">No additional admins yet.</p>}
      {admins.map((a) => (
        <div className="option-row" key={a.uid}>
          <input
            type="text"
            readOnly
            value={a.label ? `${a.label} — ${a.uid}` : a.uid}
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            className="btn ghost small"
            disabled={busy}
            onClick={() => remove(a.uid)}
          >
            Remove
          </button>
        </div>
      ))}

      <div className="inline">
        <div className="field">
          <label>Admin UID</label>
          <input
            type="text"
            placeholder="e.g. aqAnygCl3nWkrKzwxLHPs..."
            value={uid}
            onChange={(e) => setUid(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Label (optional)</label>
          <input
            type="text"
            placeholder="e.g. their name"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
      </div>
      <button
        type="button"
        className="btn ghost small"
        style={{ marginTop: 8 }}
        disabled={busy || !uid.trim()}
        onClick={add}
      >
        + Add admin
      </button>

      {error && (
        <div className="status error" style={{ marginTop: 12 }}>
          {error}
        </div>
      )}
    </div>
  );
}
