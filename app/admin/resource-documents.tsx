"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Panel } from "./operations-ui";
import type { Row } from "@/lib/platform/db";
import s from "./operations.module.css";

export function ResourceDocuments({
  resource,
  owner,
  documents,
  mayEdit = true,
  mayApprove = true,
}: {
  resource: "drivers" | "vehicles" | "support";
  owner: string;
  documents: Row[];
  mayEdit?: boolean;
  mayApprove?: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = "/api/operations/" + resource + "/documents";
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("document");
    if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024) {
      setMessage("Choose a PDF, PNG or JPEG up to 2 MB.");
      return;
    }
    setBusy(true);
    try {
      const reader = new FileReader();
      const contents = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(Error("Could not read this file."));
      });
      reader.readAsDataURL(file);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner,
          replaces: data.get("replaces") || null,
          document_type: data.get("document_type"),
          reference: data.get("reference"),
          expires_on: data.get("expires_on") || "",
          file_name: file.name,
          file_data: await contents,
        }),
      });
      if (!response.ok)
        throw Error((await response.json()).error || "Upload failed.");
      form.reset();
      setMessage("Document saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title={resource === "support" ? "Case attachments" : "Documents"}>
      <div className={s.workForm}>
        {documents.map((doc) => (
          <div key={String(doc.id)}>
            <a
              className={s.ref}
              href={endpoint + "?id=" + encodeURIComponent(String(doc.id))}
            >
              {doc.document_type} · {doc.file_name}
            </a>
            <p>
              {doc.verification && doc.verification + " · "}
              {doc.reference}
              {doc.expires_on && " · Expires " + doc.expires_on}
            </p>
            <div className={s.formActions}>
              <a
                className={s.ref}
                href={endpoint + "?preview=1&id=" + doc.id}
                target="_blank"
                rel="noreferrer"
              >
                Preview
              </a>
              {!!doc.replaced_by ? (
                <span>Replaced</span>
              ) : (
                mayApprove &&
                ["Verified", "Rejected"]
                  .filter((v) => doc.verification !== v)
                  .map((status) => (
                    <button
                      key={status}
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !confirm(
                            "Mark this document as " +
                              status.toLowerCase() +
                              "?",
                          )
                        )
                          return;
                        setBusy(true);
                        try {
                          const r = await fetch(endpoint, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: doc.id,
                              owner,
                              previous: doc.verification,
                              status,
                            }),
                          });
                          if (!r.ok) throw Error((await r.json()).error);
                          setMessage("Document reviewed.");
                          router.refresh();
                        } catch (e) {
                          setMessage(
                            e instanceof Error
                              ? e.message
                              : "Please try again.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {status === "Verified" ? "Verify" : "Reject"}
                    </button>
                  ))
              )}
            </div>
          </div>
        ))}
        {mayEdit && (
          <form className={s.workForm} onSubmit={upload}>
            <div className={s.formGrid}>
              {resource !== "support" &&
                documents.some((d) => !d.replaced_by) && (
                  <label>
                    Upload as
                    <select name="replaces">
                      <option value="">New document</option>
                      {documents
                        .filter((d) => !d.replaced_by)
                        .map((d) => (
                          <option value={String(d.id)} key={String(d.id)}>
                            Replace {d.file_name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              <label>
                Document type
                <input
                  name="document_type"
                  list={resource === "drivers" ? "driver-document-types" : undefined}
                  required
                  minLength={2}
                  maxLength={80}
                />
                {resource === "drivers" && <datalist id="driver-document-types">
                  {["Driving licence", "Identity document", "Address proof", "Profile photo"].map((label) => <option key={label} value={label}/>)}
                </datalist>}
              </label>
              <label>
                Document reference
                <input name="reference" required maxLength={120} />
              </label>
              {resource !== "support" && (
                <label>
                  Expiry date (optional)
                  <input name="expires_on" type="date" />
                </label>
              )}
              <label>
                PDF, JPEG or PNG · up to 2 MB
                <input
                  type="file"
                  name="document"
                  accept="application/pdf,image/png,image/jpeg"
                  required
                />
              </label>
            </div>
            <button className={s.quietButton} disabled={busy}>
              {busy ? "Uploading…" : "Upload document"}
            </button>
          </form>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </Panel>
  );
}
