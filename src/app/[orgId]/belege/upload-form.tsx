"use client";
import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { UploadState } from "./actions";

function Buttons({ onCamera, onFile }: { onCamera: () => void; onFile: () => void }) {
  const { pending } = useFormStatus();
  if (pending) {
    return <p className="py-3 text-sm text-slate-600">Beleg wird hochgeladen…</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" className="btn py-3 text-base" onClick={onCamera}>
        📷 Foto aufnehmen
      </button>
      <button type="button" className="btn-secondary py-3 text-base" onClick={onFile}>
        📄 Datei wählen (Foto / PDF)
      </button>
    </div>
  );
}

export function UploadForm({
  action,
}: {
  action: (state: UploadState, formData: FormData) => Promise<UploadState>;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Sobald eine Datei gewählt ist, nur diese eine senden.
  function submitWith(input: HTMLInputElement | null) {
    const form = formRef.current;
    if (!form || !input?.files?.length) return;
    const other = input === cameraRef.current ? fileRef.current : cameraRef.current;
    if (other) other.value = "";
    form.requestSubmit();
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      {state?.error && <p className="error">{state.error}</p>}
      <input
        ref={cameraRef}
        type="file"
        name="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="camera-input"
        onChange={(e) => submitWith(e.currentTarget)}
      />
      <input
        ref={fileRef}
        type="file"
        name="file"
        accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
        className="hidden"
        data-testid="file-input"
        onChange={(e) => submitWith(e.currentTarget)}
      />
      <Buttons onCamera={() => cameraRef.current?.click()} onFile={() => fileRef.current?.click()} />
    </form>
  );
}
