from __future__ import annotations

import os
from typing import Any, Dict, List, Optional

try:
    import firebase_admin
    from firebase_admin import auth, credentials, firestore
    HAS_FIREBASE = True
except ImportError:
    firebase_admin = None
    auth = None
    credentials = None
    firestore = None
    HAS_FIREBASE = False


class FirebaseService:
    """Handles Firebase Admin auth verification and Firestore persistence."""

    def __init__(self) -> None:
        self.enabled = False
        self._db = None
        if not HAS_FIREBASE:
            return

        cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
        use_emulator = os.getenv("FIRESTORE_EMULATOR_HOST") or os.getenv("FIREBASE_AUTH_EMULATOR_HOST")
        project_id = os.getenv("FIREBASE_PROJECT_ID")

        try:
            if not firebase_admin._apps:
                if cred_path and os.path.exists(cred_path):
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                elif use_emulator and project_id:
                    firebase_admin.initialize_app(options={"projectId": project_id})
                else:
                    return
            self._db = firestore.client()
            self.enabled = True
        except Exception:
            self.enabled = False

    def verify_id_token(self, authorization_header: Optional[str]) -> Optional[str]:
        """Verify Firebase Bearer token and return uid, or 'dev-user' in dev mode."""
        if os.getenv("SHOTVISION_DEV_MODE", "1") == "1" and not self.enabled:
            return "dev-user"
        if not authorization_header or not authorization_header.startswith("Bearer "):
            return None
        token = authorization_header.split(" ", 1)[1].strip()
        if not self.enabled:
            return "dev-user" if token else None
        try:
            decoded = auth.verify_id_token(token)
            return decoded.get("uid")
        except Exception:
            return None

    def save_session_results(
        self,
        uid: str,
        session_id: str,
        summary_dict: Dict[str, Any],
        shots_list: List[Dict[str, Any]],
    ) -> None:
        if not self.enabled or self._db is None:
            return

        session_ref = self._db.collection("users").document(uid).collection("sessions").document(session_id)
        session_ref.set(summary_dict, merge=True)

        batch = self._db.batch()
        for shot in shots_list:
            shot_ref = session_ref.collection("shots").document(f"shot_{shot['shot_index']:03d}")
            batch.set(shot_ref, shot)
        batch.commit()
