"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Alert, btn } from "@/components/ui";

type CameraStatus = "idle" | "opening" | "preview" | "capturing";

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

/** Captures a still photo or previews an existing image locally. */
export function PhotoPicker({
  file,
  onFile,
  label = "Vehicle photo",
}: {
  file: File | null;
  onFile: (f: File | null) => void;
  label?: string;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequest = useRef(0);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [frameReady, setFrameReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const showCamera = cameraStatus === "preview" || cameraStatus === "capturing";
  // Local preview URL for the chosen file (freed when the file changes)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => () => {
    cameraRequest.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!showCamera || !video) return;
    video.srcObject = streamRef.current;
    return () => {
      video.srcObject = null;
    };
  }, [showCamera]);

  async function openCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraRef.current?.click();
      return;
    }

    const request = ++cameraRequest.current;
    setCameraStatus("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      if (cameraRequest.current !== request) {
        stopStream(stream);
        return;
      }
      streamRef.current = stream;
      setCameraStatus("preview");
    } catch (error) {
      if (cameraRequest.current !== request) return;
      setCameraStatus("idle");
      const name = error instanceof Error ? error.name : "";
      if (name === "NotAllowedError") {
        setCameraError("Allow camera access in your browser, then try again.");
      } else if (name === "NotFoundError") {
        setCameraError("No camera was found. Connect a camera or choose a photo.");
      } else {
        setCameraError("Could not open the camera. Close any other app using it, or choose a photo.");
      }
    }
  }

  function closeCamera() {
    cameraRequest.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    setFrameReady(false);
    setCameraStatus("idle");
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Could not capture a photo. Try again or choose a file.");
      return;
    }

    const request = cameraRequest.current;
    setCameraError(null);
    setCameraStatus("capturing");
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (cameraRequest.current !== request) return;
      if (!blob) {
        setCameraStatus("preview");
        setCameraError("Could not capture a photo. Try again or choose a file.");
        return;
      }
      closeCamera();
      onFile(new File([blob], "camera-photo.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.9);
  }

  return (
    <div>
      <p className="mb-1.5 text-sm text-white/80">{label}</p>
      <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-white/20 bg-white/[0.02]">
        {showCamera ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            aria-label="Live camera preview"
            className="h-full w-full object-contain"
            onLoadedData={() => setFrameReady(true)}
          />
        ) : preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img src={preview} alt="Selected photo preview" className="h-full w-full object-contain" />
        ) : (
          <div className="px-6 text-center text-sm text-white/45">
            <Icon name="camera" className="mx-auto mb-3 h-8 w-8" />
            Take a clear, well-lit photo. Fill the frame with the area you want analysed.
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {cameraStatus === "idle" && (
          <button type="button" className={btn("secondary", "sm")} onClick={openCamera}>
            <Icon name="camera" className="h-4 w-4" /> Use camera
          </button>
        )}
        {showCamera && (
          <button type="button" className={btn("primary", "sm")} disabled={!frameReady || cameraStatus === "capturing"} onClick={capturePhoto}>
            <Icon name="camera" className="h-4 w-4" />
            {cameraStatus === "capturing" ? "Capturing…" : "Capture photo"}
          </button>
        )}
        {cameraStatus !== "idle" && (
          <button type="button" className={btn("secondary", "sm")} onClick={closeCamera}>
            Cancel camera
          </button>
        )}
        <button type="button" className={btn("secondary", "sm")} onClick={() => {
          closeCamera();
          setCameraError(null);
          galleryRef.current?.click();
        }}>
          <Icon name="upload" className="h-4 w-4" /> Choose file
        </button>
        {file && cameraStatus === "idle" && (
          <button type="button" className={btn("ghost", "sm")} onClick={() => onFile(null)}>
            Remove
          </button>
        )}
      </div>
      {cameraStatus === "opening" && <p className="mt-2 text-sm text-white/60" role="status">Opening camera…</p>}
      {cameraError && <div className="mt-2"><Alert tone="warning">{cameraError}</Alert></div>}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}
