import os
import re
import uuid
from pathlib import Path
from typing import Optional

from app.core.config import get_settings


def _safe_filename(name: str) -> str:
    base = os.path.basename(name)
    return re.sub(r"[^a-zA-Z0-9._-]", "_", base)


class StorageService:
    def save_bytes(self, *, tenant_id: str, chatbot_id: str, filename: str, data: bytes, content_type: str) -> str:
        settings = get_settings()
        safe = _safe_filename(filename)
        object_key = f"tenants/{tenant_id}/chatbots/{chatbot_id}/{uuid.uuid4().hex}_{safe}"

        if settings.STORAGE_BACKEND == "firebase" and settings.FIREBASE_STORAGE_BUCKET:
            from firebase_admin import storage as fb_storage
            from app.core.firebase import init_firebase_admin

            init_firebase_admin()
            bucket = fb_storage.bucket(settings.FIREBASE_STORAGE_BUCKET)
            blob = bucket.blob(object_key)
            blob.upload_from_string(data, content_type=content_type)
            return f"gs://{settings.FIREBASE_STORAGE_BUCKET}/{object_key}"

        if settings.STORAGE_BACKEND == "s3" and settings.S3_BUCKET_NAME:
            import boto3

            client = boto3.client(
                "s3",
                endpoint_url=settings.S3_ENDPOINT_URL or None,
                aws_access_key_id=settings.S3_ACCESS_KEY_ID or None,
                aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY or None,
            )
            client.put_object(
                Bucket=settings.S3_BUCKET_NAME,
                Key=object_key,
                Body=data,
                ContentType=content_type,
            )
            return f"s3://{settings.S3_BUCKET_NAME}/{object_key}"

        base_dir = Path(settings.LOCAL_UPLOAD_DIR).resolve()
        target = base_dir / object_key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return str(target)

    def delete_object(self, storage_path: Optional[str]) -> None:
        if not storage_path:
            return
        settings = get_settings()
        try:
            if storage_path.startswith("gs://") and settings.FIREBASE_STORAGE_BUCKET:
                from firebase_admin import storage as fb_storage

                key = storage_path.split(f"gs://{settings.FIREBASE_STORAGE_BUCKET}/", 1)[-1]
                bucket = fb_storage.bucket(settings.FIREBASE_STORAGE_BUCKET)
                bucket.blob(key).delete()
            elif storage_path.startswith("s3://") and settings.S3_BUCKET_NAME:
                import boto3

                key = storage_path.split(f"s3://{settings.S3_BUCKET_NAME}/", 1)[-1]
                client = boto3.client(
                    "s3",
                    endpoint_url=settings.S3_ENDPOINT_URL or None,
                    aws_access_key_id=settings.S3_ACCESS_KEY_ID or None,
                    aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY or None,
                )
                client.delete_object(Bucket=settings.S3_BUCKET_NAME, Key=key)
            else:
                path = Path(storage_path)
                if path.exists() and path.is_file():
                    path.unlink()
        except Exception:
            pass


storage_service = StorageService()
