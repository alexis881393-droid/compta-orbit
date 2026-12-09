"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { ClipboardText, ImageSquare, Crop, Trash, UploadSimple } from "@phosphor-icons/react";
import { Button, cx } from "@/components/ui";

const RATIOS = [
  { label: "Flyer 4:5", value: 4 / 5 },
  { label: "Story 9:16", value: 9 / 16 },
  { label: "Carré", value: 1 },
  { label: "Paysage 16:9", value: 16 / 9 },
];

const MAX_SIDE = 1600;

/** Découpe la zone choisie dans un canvas et renvoie un JPEG. */
async function cropToBlob(src: string, area: Area): Promise<Blob> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Recadrage impossible"))), "image/jpeg", 0.88));
}

/**
 * Choix d'un flyer : Ctrl+V, glisser-déposer ou explorateur de fichiers, puis recadrage.
 * `value` = image finale (Blob recadré) ; `existingUrl` = image déjà publiée.
 */
export function FlyerPicker({
  value,
  onChange,
  existingUrl,
  onRemoveExisting,
}: {
  value: Blob | null;
  onChange: (b: Blob | null) => void;
  existingUrl?: string | null;
  onRemoveExisting?: () => void;
}) {
  const [source, setSource] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [ratio, setRatio] = useState(RATIOS[0].value);
  const [area, setArea] = useState<Area | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback((file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Ce fichier n'est pas une image.");
    if (file.size > 20 * 1024 * 1024) return setError("Image trop lourde (20 Mo maximum avant recadrage).");
    setError(null);
    setSource((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  }, []);

  // Ctrl+V n'importe où tant que le sélecteur est affiché
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      if (!item) return; // du texte : on laisse le collage normal
      e.preventDefault();
      load(item.getAsFile());
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [load]);

  // Aperçu du Blob validé
  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  async function validate() {
    if (!source || !area) return;
    try {
      onChange(await cropToBlob(source, area));
      URL.revokeObjectURL(source);
      setSource(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recadrage impossible");
    }
  }

  /* ---------- Étape recadrage ---------- */
  if (source) {
    return (
      <div className="space-y-4">
        <div className="relative h-[340px] overflow-hidden rounded-2xl border border-gold/30 bg-ink">
          <Cropper
            image={source}
            crop={crop}
            zoom={zoom}
            aspect={ratio}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, px) => setArea(px)}
            showGrid
            style={{ cropAreaStyle: { border: "1px solid #d9c07f", color: "rgba(7,6,5,0.72)" } }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RATIOS.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRatio(r.value)}
              className={cx(
                "rounded-full border px-3 py-1 text-xs transition-all duration-500 ease-orbit",
                ratio === r.value ? "border-gold bg-gold text-ink" : "border-line text-ash hover:text-bone",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-xs text-ash">
          Zoom
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[#d9c07f]" />
        </label>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              URL.revokeObjectURL(source);
              setSource(null);
            }}
          >
            Annuler
          </Button>
          <Button type="button" size="sm" onClick={validate} icon={<Crop size={12} />}>
            Valider le recadrage
          </Button>
        </div>
      </div>
    );
  }

  const shown = preview ?? existingUrl ?? null;

  /* ---------- Aperçu ---------- */
  if (shown) {
    return (
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shown} alt="Flyer" className="max-h-56 rounded-xl border border-gold/30 object-contain" />
        <div className="flex flex-col gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()} icon={<UploadSimple size={12} />}>
            Changer
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="hover:!text-crimson"
            onClick={() => {
              if (value) onChange(null);
              else onRemoveExisting?.();
            }}
            icon={<Trash size={12} />}
          >
            Retirer
          </Button>
          <p className="max-w-[18ch] text-[11px] text-ash">Ctrl+V pour coller une autre image.</p>
        </div>
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => (load(e.target.files?.[0]), (e.target.value = ""))} />
      </div>
    );
  }

  /* ---------- Zone de dépôt ---------- */
  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          load(e.dataTransfer.files?.[0]);
        }}
        className={cx(
          "flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-6 py-10 text-center transition-all duration-500 ease-orbit",
          dragging ? "border-gold bg-gold/10" : "border-line hover:border-gold/50 hover:bg-gold/[0.03]",
        )}
      >
        <ImageSquare size={34} weight="thin" className="text-gold" />
        <span className="text-sm text-bone">Ajouter un flyer</span>
        <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-ash">
          <span className="inline-flex items-center gap-1.5">
            <ClipboardText size={13} weight="light" /> Ctrl+V pour coller
          </span>
          <span>Glisser-déposer</span>
          <span>Cliquer pour parcourir</span>
        </span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => (load(e.target.files?.[0]), (e.target.value = ""))} />
      {error && <p className="mt-2 text-xs text-crimson">{error}</p>}
    </div>
  );
}
