import os
import threading
from faster_whisper import WhisperModel

_model = None
_model_lock = threading.Lock()


def get_whisper_model() -> WhisperModel:
    """
    Lazy-load Whisper model on first use with thread safety.
    Avoids duplicate loads when concurrent requests hit the worker on boot.
    """
    global _model

    if _model is None:
        with _model_lock:
            if _model is None:
                model_size = os.getenv("WHISPER_MODEL_SIZE", "base").strip() or "base"
                print(f"⏳ Loading Faster-Whisper model '{model_size}' (first request)...")

                _model = WhisperModel(
                    model_size,
                    device="cpu",
                    compute_type="int8"
                )

                print("✅ Whisper model loaded successfully!")

    return _model
